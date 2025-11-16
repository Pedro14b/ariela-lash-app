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
      searchQuery: '',
      promptVisible: false,
      promptNome: '',
      promptHorario: null,
      selectedClientId: null,
      selectedClientName: '',
      showNewClientForm: false,
      newClientPhone: '',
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
      const { getClientes } = await import('../utils/database');
      const clientes = await getClientes();

      // transformar rows em mapa { date: { time: ag } }
      const map = {};
      (rows || []).forEach((r) => {
        const [date, time] = (r.data_hora || '').split(' ');
        const horario = time ? time.slice(0, 5) : '';
        if (!map[date]) map[date] = {};
        map[date][horario] = {
          id: r.id,
          cliente_id: r.cliente_id,
          cliente: r.nome,
          procedimento: r.procedimento,
          horario,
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
    const { dataSelecionada, promptHorario, promptNome, selectedClientId, showNewClientForm, newClientPhone, selectedProcedure } = this.state;
    let clienteId = selectedClientId;
    let clienteNome = promptNome.trim();

    if (!clienteNome) {
      Alert.alert('Erro', 'Informe o nome do cliente.');
      return;
    }

    try {
      if (showNewClientForm) {
        clienteId = await addCliente(clienteNome, newClientPhone || '', JSON.stringify([{ data: dataSelecionada, procedimento: selectedProcedure }]));
      } else if (!clienteId) {
        let cliente = await getClienteByName(clienteNome);
        if (!cliente) {
          clienteId = await addCliente(clienteNome, '', JSON.stringify([{ data: dataSelecionada, procedimento: selectedProcedure }]));
        } else {
          clienteId = cliente.id;
        }
      }

      const dataHoraStr = `${dataSelecionada} ${promptHorario}:00`;
      await addAgendamento(clienteId, dataHoraStr, selectedProcedure, 60);

      // agenda notificação (15 minutos antes)
      const dataHora = new Date(`${dataSelecionada}T${promptHorario}`);
      NotificationService.agendarNotificacao(dataHora, clienteNome, 15).catch(e => console.warn('Erro ao agendar notificação:', e));

      await this.carregarDados();
      this.setState({ 
        promptVisible: false, 
        promptNome: '', 
        promptHorario: null, 
        selectedClientId: null, 
        selectedClientName: '', 
        showNewClientForm: false, 
        newClientPhone: '', 
        selectedProcedure: 'Alongamento de Cílios' 
      });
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
            if (this.props.onVoltar) this.props.onVoltar();
            else if (this.props.navigation?.goBack) this.props.navigation.goBack();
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
                    <Text style={ag ? styles.textoOcupado : styles.textoLivre}>{horario}</Text>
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

              {/* Barra de busca */}
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF9FB', borderWidth: 2, borderColor: '#E07A9D', borderRadius: 8, marginBottom: 10, paddingHorizontal: 12 }}>
                <TextInput
                  style={{ flex: 1, padding: 10, fontSize: 16, color: '#8A2A5E' }}
                  placeholder="🔍 Buscar cliente..."
                  placeholderTextColor="#C9A0B0"
                  value={this.state.searchQuery}
                  onChangeText={(text) => this.setState({ searchQuery: text })}
                />
                {this.state.searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => this.setState({ searchQuery: '' })} style={{ padding: 8 }}>
                    <Text style={{ color: '#E07A9D', fontSize: 18 }}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Lista de clientes */}
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                {clientes && clientes.length > 0 ? (
                  clientes
                    .filter(c => {
                      const query = this.state.searchQuery.toLowerCase();
                      if (!query) return true;
                      const nome = (c.nome || '').toLowerCase();
                      const telefone = (c.telefone || '').toLowerCase();
                      return nome.includes(query) || telefone.includes(query);
                    })
                    .map((c) => (
                    <TouchableOpacity
                      key={c.id || c.telefone || String(c.nome)}
                      onPress={() => this.setState({ selectedClientId: c.id, selectedClientName: c.nome, promptNome: c.nome, showNewClientForm: false, searchQuery: '' })}
                      style={{ padding: 10, borderBottomWidth: 1, borderColor: '#eee', backgroundColor: selectedClientId === c.id ? '#FADADD' : '#fff' }}
                    >
                      <Text style={{ fontWeight: '600', color: '#8A2A5E' }}>{c.nome}</Text>
                      <Text style={{ color: '#666' }}>{c.telefone}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={{ color: '#666', marginBottom: 8 }}>Nenhum cliente registrado.</Text>
                )}
              </ScrollView>

              <TouchableOpacity onPress={() => this.setState({ showNewClientForm: !showNewClientForm, selectedClientId: null, searchQuery: '' })} style={{ marginBottom: 10 }}>
                <Text style={{ color: '#E07A9D' }}>{showNewClientForm ? 'Cancelar novo cliente' : '+ Adicionar novo cliente'}</Text>
              </TouchableOpacity>

              {showNewClientForm && (
                <>
                  <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Nome do cliente</Text>
                  <TextInput value={promptNome} onChangeText={(t) => this.setState({ promptNome: t })} placeholderTextColor="#C9A0B0" style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8, color: '#8A2A5E' }} />
                  <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Telefone (opcional)</Text>
                  <TextInput value={newClientPhone} onChangeText={(t) => this.setState({ newClientPhone: t })} placeholderTextColor="#C9A0B0" style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8, color: '#8A2A5E' }} />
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
                  <TextInput value={promptNome} onChangeText={(t) => this.setState({ promptNome: t })} placeholderTextColor="#C9A0B0" style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, color: '#8A2A5E' }} />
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
  textoLivre: {
    color: '#8A2A5E',
    fontSize: 16,
    fontWeight: '500',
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
