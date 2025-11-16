// utils/PushNotification.js
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

class NotificationService {
  async configure() {
    try {
      if (Constants.appOwnership === 'expo') {
        console.warn(
          '[NotificationService] Expo Go detectado. Notificações remotas não funcionarão.\n' +
            'Para testar, use EAS Build: https://docs.expo.dev/build/introduction/'
        );
      }

      if (!Device.isDevice) {
        console.warn('[NotificationService] Emulador/Simulador detectado - funcionalidade limitada.');
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      console.log('[NotificationService] Status de permissão:', finalStatus);
    } catch (e) {
      console.warn('Erro ao configurar notificações:', e);
    }
  }

  async agendarNotificacao(dataHora, cliente, minutosAntes = 15) {
    const dataAgendamento = new Date(dataHora);
    const dataNotif = new Date(dataAgendamento);
    dataNotif.setMinutes(dataNotif.getMinutes() - minutosAntes);
    
    // Formatar data e hora para exibição
    const dia = dataAgendamento.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const hora = dataAgendamento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    try {
      // Notificação imediata de confirmação
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '✅ Agendamento Confirmado',
          body: `Cliente: ${cliente}\nData: ${dia}\nHorário: ${hora}`,
        },
        trigger: null, // null = imediato
      });

      // Notificação de lembrete (15 minutos antes)
      if (dataNotif > new Date()) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '⏰ Atendimento em 15 minutos!',
            body: `Cliente: ${cliente}\nHorário: ${hora}\n\n💬 Lembre-se de confirmar com a cliente!`,
          },
          trigger: { date: dataNotif },
        });
        console.log('[NotificationService] Lembrete agendado para', dataNotif.toString());
      }
    } catch (e) {
      console.warn('Erro ao agendar notificação:', e);
    }
  }

  async cancelarTodas() {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('[NotificationService] Todas as notificações canceladas');
    } catch (e) {
      console.warn('Erro ao cancelar notificações:', e);
    }
  }
}

export default new NotificationService();
