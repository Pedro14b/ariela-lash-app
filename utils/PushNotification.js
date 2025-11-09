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
      // Detect environment and provide a clearer warning when running in Expo Go
      // or in simulators/emulators where remote push notifications are not
      // supported. This helps avoid confusion for developers testing locally.
      if (Constants.appOwnership === 'expo') {
        console.warn(
          '[NotificationService] Running in Expo Go. Remote push notifications (expo push) will NOT work here.\n' +
            'To test remote push notifications, build a development client or a standalone app with EAS Build:\n' +
            'https://docs.expo.dev/clients/introduction/ and https://docs.expo.dev/build/introduction/'
        );
      }

      // Emulators e alguns ambientes podem não ser dispositivos reais.
      if (!Device.isDevice) {
        console.warn('[NotificationService] Device.isDevice is false — push behavior may be limited in simulator/emulator.');
      }

      // Peça permissão em qualquer ambiente (Expo Go / device); alguns emuladores
      // podem retornar falsos negativos para Device.isDevice, então é mais seguro
      // checar e solicitar permissões sempre.
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      console.log('[NotificationService] permission status:', finalStatus);
    } catch (e) {
      console.warn('Erro ao configurar notificações:', e);
    }
  }

  async agendarNotificacao(dataHora, cliente, minutosAntes = 10) {
    const dataNotif = new Date(dataHora);
    dataNotif.setMinutes(dataNotif.getMinutes() - minutosAntes);
    const agora = new Date();
    if (dataNotif <= agora) return;

    try {
      // Use um objeto explícito de trigger para maior compatibilidade.
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Lembrete',
          body: `Atendimento com ${cliente} em ${minutosAntes} minutos!`,
        },
        trigger: { date: dataNotif },
      });
      console.log('[NotificationService] scheduled notification at', dataNotif.toString());
    } catch (e) {
      console.warn('Erro ao agendar notificação (expo-notifications):', e);
    }
  }

  // utilitário para depuração: cancela todas as notificações agendadas
  async cancelarTodas() {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('[NotificationService] cancelou todas as notificações agendadas');
    } catch (e) {
      console.warn('Erro ao cancelar notificações:', e);
    }
  }
}

export default new NotificationService();
