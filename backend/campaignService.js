const { db } = require('./firebase');
const { doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, where, getDocs, addDoc } = require('firebase/firestore');
const partnerService = require('./partnerService');
const zernioService = require('./zernioService');

class CampaignService {
    constructor() {
        this.activeCampaigns = new Map(); // campaignId -> boolean isProcessing
        this.unsubscribe = null;
    }

    init() {
        console.log('[CampaignService] Inicializando motor de despacho de campañas masivas...');
        this.listenCampaigns();
    }

    listenCampaigns() {
        try {
            const q = query(collection(db, 'campaigns'), where('status', '==', 'sending'));
            this.unsubscribe = onSnapshot(q, (snapshot) => {
                snapshot.docChanges().forEach((change) => {
                    if (change.type === 'added' || change.type === 'modified') {
                        const campaign = { id: change.doc.id, ...change.doc.data() };
                        if (campaign.status === 'sending' && !this.activeCampaigns.get(campaign.id)) {
                            this.processCampaign(campaign);
                        }
                    }
                });
            }, (err) => {
                console.error('[CampaignService] Error escuchando campañas:', err.message);
            });
        } catch (err) {
            console.error('[CampaignService] Error en listenCampaigns:', err.message);
        }
    }

    async processCampaign(campaign) {
        const campaignId = campaign.id;
        this.activeCampaigns.set(campaignId, true);
        console.log(`[CampaignService] 🚀 Iniciando procesamiento de campaña: "${campaign.name}" (${campaign.engine})`);

        try {
            const recipients = campaign.recipients || [];
            let sentCount = campaign.sentCount || 0;
            let failedCount = campaign.failedCount || 0;

            for (let i = 0; i < recipients.length; i++) {
                // Verificar si la campaña fue pausada o cancelada en Firestore antes de cada envío
                const currentDoc = await getDoc(doc(db, 'campaigns', campaignId));
                if (!currentDoc.exists()) {
                    console.log(`[CampaignService] Campaña ${campaignId} eliminada. Deteniendo.`);
                    break;
                }
                const currentData = currentDoc.data();
                if (currentData.status !== 'sending') {
                    console.log(`[CampaignService] Campaña ${campaignId} pausada o detenida (status: ${currentData.status}).`);
                    break;
                }

                const rec = recipients[i];
                if (rec.status === 'sent') {
                    continue; // ya enviado previamente
                }

                // Armar mensaje personalizado con variables
                const text = this.formatMessage(campaign.messageTemplate || '', rec);

                try {
                    console.log(`[CampaignService] [${i + 1}/${recipients.length}] Despachando a ${rec.name || rec.phone}...`);
                    
                    if (campaign.engine === 'zernio') {
                        // Motor Zernio / Meta Cloud API (Oficial)
                        await this.sendViaZernio(rec.phone, text, campaign.workspaceId || 'cob');
                    } else if (campaign.engine === 'whatsapp_multigroup') {
                        // Motor Multigrupo WhatsApp Directo
                        await this.sendViaPartnerWhatsApp(rec.phone, text);
                    } else {
                        // Motor Goteo 1 a 1 WhatsApp Directo (Drip Rate)
                        await this.sendViaPartnerWhatsApp(rec.phone, text);
                    }

                    rec.status = 'sent';
                    rec.sentAt = Date.now();
                    sentCount++;
                } catch (sendErr) {
                    console.error(`[CampaignService] Error despachando a ${rec.phone}:`, sendErr.message);
                    rec.status = 'failed';
                    rec.error = sendErr.message;
                    failedCount++;
                }

                // Actualizar progreso en Firestore
                await updateDoc(doc(db, 'campaigns', campaignId), {
                    recipients: recipients,
                    sentCount: sentCount,
                    failedCount: failedCount,
                    updatedAt: Date.now()
                });

                // Registrar log individual de campaña
                await addDoc(collection(db, 'campaign_logs'), {
                    campaignId: campaignId,
                    campaignName: campaign.name,
                    recipientName: rec.name || '',
                    recipientPhone: rec.phone,
                    status: rec.status,
                    engine: campaign.engine,
                    timestamp: Date.now()
                }).catch(() => {});

                // Pausa de seguridad (Rate Limiting)
                if (i < recipients.length - 1) {
                    let delayMs = 1000;
                    if (campaign.engine === 'whatsapp_direct_drip') {
                        const baseSec = Number(campaign.dripIntervalSeconds) || 10;
                        const jitter = (Math.random() * 3 - 1.5); // +- 1.5s de variación humana
                        delayMs = Math.max(4000, Math.round((baseSec + jitter) * 1000));
                        console.log(`[CampaignService] Pausa anti-spam humana: ${(delayMs / 1000).toFixed(1)}s...`);
                    } else if (campaign.engine === 'whatsapp_multigroup') {
                        delayMs = 3500;
                    } else {
                        delayMs = 800; // Zernio / Cloud API
                    }
                    await new Promise(res => setTimeout(res, delayMs));
                }
            }

            // Verificar si todos los destinatarios fueron procesados
            const allProcessed = recipients.every(r => r.status === 'sent' || r.status === 'failed');
            if (allProcessed) {
                console.log(`[CampaignService] ✅ Campaña "${campaign.name}" completada: ${sentCount} enviados, ${failedCount} fallidos.`);
                await updateDoc(doc(db, 'campaigns', campaignId), {
                    status: 'completed',
                    completedAt: Date.now()
                });
            }
        } catch (err) {
            console.error(`[CampaignService] Error general en campaña ${campaignId}:`, err);
        } finally {
            this.activeCampaigns.delete(campaignId);
        }
    }

    formatMessage(template, rec) {
        let msg = template || '';
        const name = rec.name || 'Hola';
        const phone = rec.phone || '';
        const extra = rec.extra || '';

        msg = msg.replace(/{nombre}/gi, name);
        msg = msg.replace(/{name}/gi, name);
        msg = msg.replace(/{telefono}/gi, phone);
        msg = msg.replace(/{phone}/gi, phone);
        msg = msg.replace(/{dato}/gi, extra);
        msg = msg.replace(/{extra}/gi, extra);
        msg = msg.replace(/{tratamiento}/gi, extra);
        return msg;
    }

    async sendViaZernio(phone, text, workspaceId) {
        let cleanPhone = String(phone || '').replace(/[^0-9]/g, '');
        if (!cleanPhone) throw new Error('Número de teléfono inválido');

        // Formato internacional argentino si empieza con 11 o 15
        if (cleanPhone.length === 10) cleanPhone = '549' + cleanPhone;
        else if (cleanPhone.length === 11 && cleanPhone.startsWith('9')) cleanPhone = '54' + cleanPhone;

        const targetChat = `${cleanPhone}@c.us`;
        await zernioService.dispatchOutboxMessage({
            chatId: targetChat,
            text: text,
            workspaceId: workspaceId || 'cob',
            channel: 'whatsapp'
        });
    }

    async sendViaPartnerWhatsApp(phoneOrGroupId, text) {
        if (!partnerService.isReady()) {
            throw new Error('WhatsApp Directo no está conectado. Verifica la sección Canales.');
        }

        let targetJid = String(phoneOrGroupId || '').trim();
        if (!targetJid.includes('@')) {
            let clean = targetJid.replace(/[^0-9]/g, '');
            if (clean.length === 10) clean = '549' + clean;
            targetJid = `${clean}@c.us`;
        }

        return await partnerService.sendMessage(targetJid, text);
    }
}

module.exports = new CampaignService();
