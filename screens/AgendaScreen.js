// screens/AgendaScreen.js
import React, { Component } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { getAllAgendamentos, getClienteByName, addCliente, addAgendamento, deleteAgendamento } from '../utils/database';
import { Ionicons } from '@expo/vector-icons';
import NotificationService from '../utils/PushNotification';

export default class AgendaScreen extends Component {
  constructor(props) {
    super(props);
    const hoje = new Date().toISOString().split('T')[0];
    this.state = {
      dataSelecionada: hoje,
      agendamentos: {},
      clientes: [],
      // modal prompt state
      promptVisible: false,
      promptNome: '',
      promptHorario: null,
      selectedClientId: null,
      selectedClientName: '',
      showNewClientForm: false,
      newClientPhone: '',
      // tipo de serviço selecionado (default)
      selectedProcedure: 'Alongamento de Cílios',
      serviceTypes: ['Alongamento de Cílios', 'Refill', 'Remoção', 'Higienização'],
    };
  }

  async componentDidMount() {
    await this.carregarDados();
  }

  async carregarDados() {
    try {
      const rows = await getAllAgendamentos();
      const clientes = await (async () => {
        try {
          return await (await import('../utils/database')).getClientes();
        } catch (e) {
          // fallback: usar função importada no topo
          try {
            const { getClientes } = require('../utils/database');
            return await getClientes();
          } catch (_) {
            return [];
          }
        }
      })();

      // transformar rows em mapa { date: { time: ag } }
      const map = {};
      (rows || []).forEach((r) => {
        const parts = (r.data_hora || '').split(' ');
        const date = parts[0];
        const time = parts[1] ? parts[1].slice(0, 5) : '';
        if (!map[date]) map[date] = {};
        // include ids and raw data_hora so we can delete or reference the appointment
        map[date][time] = {
          id: r.id,
          cliente_id: r.cliente_id,
          cliente: r.nome,
          procedimento: r.procedimento,
          horario: time,
          data_hora: r.data_hora,
        };
      });

      this.setState({ agendamentos: map, clientes });
    } catch (e) {
      console.warn('Erro ao carregar dados da agenda:', e);
      this.setState({ agendamentos: {}, clientes: [] });
    }
  }

  // abre o modal para inserir nome do cliente
  abrirPrompt(horario) {
    this.setState({ promptVisible: true, promptHorario: horario, promptNome: '', selectedClientId: null, selectedClientName: '', showNewClientForm: false, newClientPhone: '', selectedProcedure: 'Alongamento de Cílios' });
  }

  async confirmarAgendamento() {
    const { dataSelecionada, promptHorario, promptNome, agendamentos, selectedClientId, selectedClientName, showNewClientForm, newClientPhone, selectedProcedure } = this.state;
    // se usuário escolheu criar novo cliente
    let clienteId = selectedClientId;
    let clienteNome = selectedClientName || promptNome;

    try {
      if (showNewClientForm) {
        const nomeTrim = (promptNome || '').trim();
        if (!nomeTrim) {
          Alert.alert('Erro', 'Informe o nome do cliente.');
          return;
        }
  clienteId = await addCliente(nomeTrim, newClientPhone || '', JSON.stringify([{ data: dataSelecionada, procedimento: selectedProcedure }]));
        clienteNome = nomeTrim;
      } else if (!clienteId) {
        // se não escolheu cliente existente nem criou novo, tentar usar promptNome como fallback
        const nomeTrim = (promptNome || '').trim();
        if (!nomeTrim) {
          Alert.alert('Erro', 'Selecione ou informe o nome do cliente.');
          return;
        }
        // busca cliente por nome; cria se não existir
        let cliente = await getClienteByName(nomeTrim);
        if (!cliente) {
          clienteId = await addCliente(nomeTrim, '', JSON.stringify([{ data: dataSelecionada, procedimento: selectedProcedure }]));
        } else {
          clienteId = cliente.id;
        }
        clienteNome = nomeTrim;
      }

      // persistir agendamento no formato 'YYYY-MM-DD HH:MM:SS'
      const dataHoraStr = `${dataSelecionada} ${promptHorario}:00`;
  await addAgendamento(clienteId, dataHoraStr, selectedProcedure, 60);

      // agenda notificação (10 minutos antes)
      const dataHora = new Date(`${dataSelecionada}T${promptHorario}`);
      try {
        NotificationService.agendarNotificacao(dataHora, clienteNome, 10);
      } catch (e) {
        console.warn('Erro ao agendar notificação:', e);
      }

      // Recarregar dados
      await this.carregarDados();

  this.setState({ promptVisible: false, promptNome: '', promptHorario: null, selectedClientId: null, selectedClientName: '', showNewClientForm: false, newClientPhone: '', selectedProcedure: 'Alongamento de Cílios' });
      Alert.alert('Sucesso', `Agendado para ${promptHorario}!`);
    } catch (e) {
      console.warn('Erro ao salvar agendamento:', e);
      Alert.alert('Erro', 'Não foi possível salvar o agendamento.');
    }
  }

  gerarHorarios() {
    const horarios = [];
    for (let h = 8; h <= 18; h++) {
      const minutos = h === 8 ? [30] : h === 18 ? [] : [0, 30];
      for (let m of minutos) {
        horarios.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
      }
    }
    return horarios;
  }

  render() {
  const { dataSelecionada, agendamentos, promptVisible, promptNome } = this.state;
  const { clientes, selectedClientId, showNewClientForm, newClientPhone } = this.state;
    const horarios = this.gerarHorarios();
    const agendamentosDoDia = agendamentos[dataSelecionada] || {};

    // gerar markedDates para o calendario (datas com agendamentos terão um ponto)
    const markedDates = { [dataSelecionada]: { selected: true, selectedColor: '#F4A7B9' } };
    Object.keys(agendamentos).forEach((d) => {
      if (!markedDates[d]) markedDates[d] = { marked: true, dotColor: '#E07A9D' };
      else markedDates[d] = { ...markedDates[d], marked: true, dotColor: '#E07A9D' };
    });

    return (
      <View style={styles.container}>
        <TouchableOpacity
          onPress={() => {
            if (this.props.onVoltar) return this.props.onVoltar();
            if (this.props.navigation) {
              try {
                if (this.props.navigation.canGoBack && this.props.navigation.canGoBack()) this.props.navigation.goBack();
                else this.props.navigation.navigate && this.props.navigation.navigate('Home');
              } catch (e) {
                // fallback silencioso
              }
            }
          }}
          style={styles.botaoVoltar}
        >
          <Text style={styles.textoVoltar}>← Voltar</Text>
        </TouchableOpacity>

        <Calendar
          onDayPress={(day) => this.setState({ dataSelecionada: day.dateString })}
          markedDates={markedDates}
          theme={{
            selectedDayBackgroundColor: '#F4A7B9',
            todayTextColor: '#E07A9D',
            arrowColor: '#E07A9D',
            monthTextColor: '#E07A9D',
            textDayFontWeight: '400',
          }}
        />

  <Text style={styles.subtitulo}>Agenda de {dataSelecionada}</Text>
  <ScrollView style={styles.scrollHorarios} contentContainerStyle={{ paddingBottom: 120 }}>
          {horarios.map((horario) => {
            const ag = agendamentosDoDia[horario];
            return (
              <TouchableOpacity
                key={horario}
                style={[styles.slot, ag ? styles.slotOcupado : null]}
                onPress={() => (ag ? null : this.abrirPrompt(horario))}
                onLongPress={() => (ag ? this.confirmarCancelarAgendamento(ag) : null)}
                disabled={!!ag && false}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={ag ? styles.textoOcupado : null}>{horario}</Text>
                    {ag && <Text style={styles.clienteAgendado}>{ag.cliente}</Text>}
                  </View>
                  {ag && (
                    <TouchableOpacity
                      onPress={() => this.confirmarCancelarAgendamento(ag)}
                      style={styles.deleteIcon}
                    >
                      <Ionicons name="trash" size={18} color="#8A2A5E" />
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Modal para selecionar cliente existente ou criar novo */}
        <Modal visible={promptVisible} transparent animationType="slide">
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
            <View style={{ width: '95%', maxHeight: '80%', backgroundColor: '#fff', padding: 20, borderRadius: 8 }}>
              <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Selecionar cliente</Text>

              {/* Lista de clientes */}
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                {clientes && clientes.length > 0 ? (
                  clientes.map((c) => (
                    <TouchableOpacity
                      key={c.id || c.telefone || String(c.nome)}
                      onPress={() => this.setState({ selectedClientId: c.id, selectedClientName: c.nome, promptNome: c.nome, showNewClientForm: false })}
                      style={{ padding: 10, borderBottomWidth: 1, borderColor: '#eee', backgroundColor: selectedClientId === c.id ? '#FADADD' : '#fff' }}
                    >
                      <Text style={{ fontWeight: '600' }}>{c.nome}</Text>
                      <Text style={{ color: '#666' }}>{c.telefone}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={{ color: '#666', marginBottom: 8 }}>Nenhum cliente registrado.</Text>
                )}
              </ScrollView>

              <TouchableOpacity onPress={() => this.setState({ showNewClientForm: !showNewClientForm, selectedClientId: null })} style={{ marginBottom: 10 }}>
                <Text style={{ color: '#E07A9D' }}>{showNewClientForm ? 'Cancelar novo cliente' : '+ Adicionar novo cliente'}</Text>
              </TouchableOpacity>

              {showNewClientForm && (
                <>
                  <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Nome do cliente</Text>
                  <TextInput value={promptNome} onChangeText={(t) => this.setState({ promptNome: t })} style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8 }} />
                  <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Telefone (opcional)</Text>
                  <TextInput value={newClientPhone} onChangeText={(t) => this.setState({ newClientPhone: t })} style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8 }} />
                </>
              )}

              {/* Seleção do tipo de serviço */}
              <Text style={{ fontWeight: 'bold', marginTop: 8, marginBottom: 6 }}>Tipo de serviço</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                {this.state.serviceTypes.map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => this.setState({ selectedProcedure: s })}
                    style={{
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: this.state.selectedProcedure === s ? '#E07A9D' : '#ddd',
                      backgroundColor: this.state.selectedProcedure === s ? '#FADADD' : '#fff',
                      marginRight: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ color: this.state.selectedProcedure === s ? '#8A2A5E' : '#333' }}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {!showNewClientForm && (
                <>
                  <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Ou informe o nome rapidamente</Text>
                  <TextInput value={promptNome} onChangeText={(t) => this.setState({ promptNome: t })} style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6 }} />
                </>
              )}

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                <TouchableOpacity style={{ marginRight: 10 }} onPress={() => this.setState({ promptVisible: false, promptNome: '' })}>
                  <Text style={{ color: '#E07A9D' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => this.confirmarAgendamento()}>
                  <Text style={{ color: '#E07A9D', fontWeight: 'bold' }}>Confirmar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  async confirmarCancelarAgendamento(ag) {
    try {
      const confirmado = await new Promise((resolve) => {
        Alert.alert(
          'Cancelar agendamento',
          `Deseja cancelar o agendamento de ${ag.nome || ag.cliente} em ${ag.data_hora}?`,
          [
            { text: 'Não', onPress: () => resolve(false), style: 'cancel' },
            { text: 'Sim', onPress: () => resolve(true) },
          ],
          { cancelable: true }
        );
      });
      if (!confirmado) return;

      if (!ag.id) {
        // fallback: try to match by cliente_id + data_hora in storage
      }

      await deleteAgendamento(ag.id);
      await this.carregarDados();
      Alert.alert('Cancelado', 'Agendamento cancelado com sucesso.');
    } catch (e) {
      console.warn('Erro cancelando agendamento:', e);
      Alert.alert('Erro', 'Não foi possível cancelar o agendamento.');
    }
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF9FB', padding: 10 },
  botaoVoltar: { alignSelf: 'flex-start', marginBottom: 10 },
  textoVoltar: { color: '#E07A9D', fontWeight: 'bold' },
  subtitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 12,
    textAlign: 'center',
    color: '#E07A9D',
  },
  scrollHorarios: { flex: 1, marginTop: 10 },
  slot: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
    backgroundColor: '#FFFFFF',
  },
  slotOcupado: {
    backgroundColor: '#FADADD',
  },
  textoOcupado: {
    color: '#E07A9D',
    fontWeight: 'bold',
  },
  clienteAgendado: {
    color: '#8A2A5E',
    fontWeight: '600',
    marginTop: 4,
  },
  deleteIcon: {
    padding: 8,
    borderRadius: 18,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#F4A7B9',
  },
});
