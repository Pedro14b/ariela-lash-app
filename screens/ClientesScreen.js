// screens/ClientesScreen.js
import React, { Component } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import { getClientes, addCliente, getAgendamentosByClient, deleteCliente, updateCliente } from '../utils/database';
import { Alert } from 'react-native';
import { Linking, Modal, ScrollView } from 'react-native';

export default class ClientesScreen extends Component {
  constructor(props) {
    super(props);
    this.state = {
      nome: '',
      telefone: '',
      clientes: [],
      searchQuery: '',
      detailVisible: false,
      detailClient: null,
      detailAppointments: [],
      editMode: false,
      editNome: '',
      editTelefone: '',
    };
  }

  parseHistorico(historico) {
    try {
      if (typeof historico === 'string') return JSON.parse(historico);
      if (Array.isArray(historico)) return historico;
    } catch (e) {
      console.warn('Erro parseando histórico:', e);
    }
    return [];
  }

  componentDidMount() {
    this.carregarClientes();
  }

  async carregarClientes() {
    try {
      const clientes = await getClientes();
      console.log('[UI] carregarClientes ->', clientes);
      this.setState({ clientes });
    } catch (e) {
      console.warn('Erro ao carregar clientes:', e);
      this.setState({ clientes: [] });
    }
  }

  async adicionarCliente() {
    if (!this.state.nome.trim()) {
      Alert.alert('Erro', 'Por favor, digite o nome do cliente.');
      return;
    }

    const novoCliente = {
      nome: this.state.nome.trim(),
      telefone: this.state.telefone.trim(),
      historico: [{ data: new Date().toISOString().split('T')[0], procedimento: 'Novo cliente' }],
    };

    try {
      // adicionar ao banco (historico salvo como JSON string)
      const newId = await addCliente(novoCliente.nome, novoCliente.telefone, JSON.stringify(novoCliente.historico));
      console.log('[UI] adicionarCliente result id:', newId);
      this.setState({ nome: '', telefone: '' });
      await this.carregarClientes();
      Alert.alert('Sucesso', 'Cliente adicionado com sucesso!');
    } catch (e) {
      console.warn('Erro ao salvar cliente:', e);
      Alert.alert('Erro', 'Não foi possível salvar o cliente.');
    }
  }

  async abrirDetalhesCliente(cliente) {
    try {
      const appts = await getAgendamentosByClient(cliente.id);
      this.setState({ detailVisible: true, detailClient: cliente, detailAppointments: appts || [], editMode: false, editNome: cliente.nome || '', editTelefone: cliente.telefone || '' });
    } catch (e) {
      console.warn('Erro ao carregar detalhes do cliente:', e);
      this.setState({ detailVisible: true, detailClient: cliente, detailAppointments: [], editMode: false, editNome: cliente.nome || '', editTelefone: cliente.telefone || '' });
    }
  }

  fecharDetalhes() {
    this.setState({ detailVisible: false, detailClient: null, detailAppointments: [] });
  }

  abrirWhatsApp(numero) {
    if (!numero) return;
    let onlyDigits = String(numero).replace(/\D/g, '');
    // Se não começar com country code (55), prefixa +55 por padrão
    if (!onlyDigits.startsWith('55')) {
      onlyDigits = `55${onlyDigits}`;
    }
    const url = `https://wa.me/${onlyDigits}`;
    Linking.openURL(url).catch((e) => console.warn('Erro abrindo WhatsApp:', e));
  }

  renderCliente({ item }) {
    const historico = this.parseHistorico(item.historico);
    const ultimo = historico.length > 0 ? historico[historico.length - 1]?.data : '-';
    const telefoneTexto = item.telefone && item.telefone.trim() ? item.telefone : 'Sem telefone';

    return (
      <TouchableOpacity onPress={() => this.abrirDetalhesCliente(item)}>
        <View style={styles.cardCliente}>
          <Text style={styles.nomeCliente}>{item.nome}</Text>
          <Text style={{ color: item.telefone && item.telefone.trim() ? '#333' : '#999' }}>📞 {telefoneTexto}</Text>
          <Text>Último: {ultimo}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  render() {
    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={styles.botaoVoltar}
          onPress={() => {
            if (this.props.onVoltar) this.props.onVoltar();
            else if (this.props.navigation?.goBack) this.props.navigation.goBack();
          }}
        >
          <Text style={styles.textoVoltar}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>Clientes</Text>

        {/* Barra de busca */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="🔍 Buscar por nome ou telefone..."
            placeholderTextColor="#C9A0B0"
            value={this.state.searchQuery}
            onChangeText={(text) => this.setState({ searchQuery: text })}
          />
          {this.state.searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => this.setState({ searchQuery: '' })} style={styles.clearButton}>
              <Text style={{ color: '#E07A9D', fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <TextInput
          style={styles.input}
          placeholder="Nome"
          placeholderTextColor="#C9A0B0"
          value={this.state.nome}
          onChangeText={(text) => this.setState({ nome: text })}
        />
        <TextInput
          style={styles.input}
          placeholder="Telefone"
          placeholderTextColor="#C9A0B0"
          value={this.state.telefone}
          onChangeText={(text) => this.setState({ telefone: text })}
        />
        <TouchableOpacity style={styles.botao} onPress={() => this.adicionarCliente()}>
          <Text style={styles.botaoTexto}>+ Adicionar Cliente</Text>
        </TouchableOpacity>

        <FlatList
          data={this.state.clientes.filter(cliente => {
            const query = this.state.searchQuery.toLowerCase();
            if (!query) return true;
            const nome = (cliente.nome || '').toLowerCase();
            const telefone = (cliente.telefone || '').toLowerCase();
            return nome.includes(query) || telefone.includes(query);
          })}
          renderItem={this.renderCliente.bind(this)}
          keyExtractor={(item) => (item.id ? String(item.id) : item.telefone)}
          style={styles.lista}
        />

        {/* Modal de detalhes do cliente */}
        <Modal visible={this.state.detailVisible} transparent animationType="slide">
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
            <View style={{ width: '95%', maxHeight: '85%', backgroundColor: '#fff', padding: 16, borderRadius: 8 }}>
              <ScrollView>
                {!this.state.editMode ? (
                  <>
                    <Text style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 8 }}>{this.state.detailClient?.nome}</Text>
                    <TouchableOpacity onPress={() => this.abrirWhatsApp(this.state.detailClient?.telefone)}>
                      <Text style={{ color: '#25D366', marginBottom: 8 }}>📱 Abrir WhatsApp — {this.state.detailClient?.telefone}</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>Editar cliente</Text>
                    <TextInput value={this.state.editNome} onChangeText={(t) => this.setState({ editNome: t })} style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8 }} />
                    <TextInput value={this.state.editTelefone} onChangeText={(t) => this.setState({ editTelefone: t })} style={{ borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8 }} />
                  </>
                )}

                <Text style={{ fontWeight: 'bold', marginTop: 8 }}>Histórico do cliente</Text>
                {(() => {
                  const hist = this.parseHistorico(this.state.detailClient?.historico);
                  return hist.length > 0 ? hist.map((h, idx) => (
                    <View key={`h-${idx}`} style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: '#eee' }}>
                      <Text>{h.data} — {h.procedimento || JSON.stringify(h)}</Text>
                    </View>
                  )) : <Text style={{ color: '#666' }}>Sem histórico registrado.</Text>;
                })()}

                <Text style={{ fontWeight: 'bold', marginTop: 12 }}>Agendamentos e serviços</Text>
                {this.state.detailAppointments && this.state.detailAppointments.length > 0 ? this.state.detailAppointments.map((a) => (
                  <View key={a.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: '#eee' }}>
                    <Text>{a.data_hora} — {a.procedimento} ({a.duracao} min)</Text>
                  </View>
                )) : <Text style={{ color: '#666' }}>Nenhum agendamento registrado.</Text>}
              </ScrollView>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                {!this.state.editMode ? (
                  <>
                    <TouchableOpacity onPress={() => this.setState({ editMode: true, editNome: this.state.detailClient?.nome || '', editTelefone: this.state.detailClient?.telefone || '' })} style={{ marginRight: 12 }}>
                      <Text style={{ color: '#E07A9D', fontWeight: 'bold' }}>Editar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => this.fecharDetalhes()} style={{ marginRight: 12 }}>
                      <Text style={{ color: '#E07A9D', fontWeight: 'bold' }}>Fechar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => this.confirmarExcluirCliente()}>
                      <Text style={{ color: '#E07A9D', fontWeight: 'bold' }}>Excluir cliente</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity onPress={() => this.salvarEdicao()} style={{ marginRight: 12 }}>
                      <Text style={{ color: '#2E7D32', fontWeight: 'bold' }}>Salvar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => this.setState({ editMode: false })} style={{ marginRight: 12 }}>
                      <Text style={{ color: '#E07A9D', fontWeight: 'bold' }}>Cancelar</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  async salvarEdicao() {
    const cliente = this.state.detailClient;
    if (!cliente || !cliente.id) return;
    const nome = (this.state.editNome || '').trim();
    const telefone = (this.state.editTelefone || '').trim();
    if (!nome) {
      Alert.alert('Erro', 'Nome não pode ficar vazio.');
      return;
    }
    try {
      const ok = await updateCliente(cliente.id, nome, telefone, cliente.historico ? (typeof cliente.historico === 'string' ? cliente.historico : JSON.stringify(cliente.historico)) : '');
      if (ok) {
        await this.carregarClientes();
        // refresh detailClient
        const updated = (await getClientes()).find((c) => c.id === cliente.id) || null;
        this.setState({ detailClient: updated, editMode: false, editNome: '', editTelefone: '' });
        Alert.alert('Salvo', 'Cliente atualizado com sucesso.');
      } else {
        Alert.alert('Erro', 'Não foi possível salvar as alterações.');
      }
    } catch (e) {
      console.warn('Erro salvando edição:', e);
      Alert.alert('Erro', 'Ocorreu um erro ao salvar as alterações.');
    }
  }

  async confirmarExcluirCliente() {
    const cliente = this.state.detailClient;
    if (!cliente || !cliente.id) return;
    Alert.alert(
      'Excluir cliente',
      `Tem certeza que deseja excluir ${cliente.nome}? Essa ação também removerá os agendamentos relacionados.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: async () => {
          try {
            const ok = await deleteCliente(cliente.id);
            if (ok) {
              await this.carregarClientes();
              this.fecharDetalhes();
              Alert.alert('Removido', 'Cliente removido com sucesso.');
            } else {
              Alert.alert('Erro', 'Não foi possível remover o cliente.');
            }
          } catch (e) {
            console.warn('Erro excluindo cliente:', e);
            Alert.alert('Erro', 'Ocorreu um erro ao excluir o cliente.');
          }
        } }
      ],
      { cancelable: true }
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF9FB', padding: 20 },
  botaoVoltar: { alignSelf: 'flex-start', marginBottom: 10 },
  textoVoltar: { color: '#E07A9D' },
  titulo: { fontSize: 24, fontWeight: 'bold', color: '#E07A9D', marginBottom: 20, textAlign: 'center' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E07A9D',
    borderRadius: 8,
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: '#8A2A5E',
  },
  clearButton: {
    padding: 8,
  },
  input: { borderWidth: 1, borderColor: '#F4A7B9', padding: 10, marginBottom: 10, borderRadius: 8, color: '#8A2A5E' },
  botao: { backgroundColor: '#F4A7B9', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 20 },
  botaoTexto: { color: 'white', fontWeight: 'bold' },
  lista: { marginTop: 10 },
  cardCliente: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    marginVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FADADD',
  },
  nomeCliente: { fontWeight: 'bold', fontSize: 16, color: '#E07A9D' },
});
