# Documentação Completa - Ariela Lash App

## Índice
1. [Visão Geral](#visão-geral)
2. [App.tsx - Arquivo Principal](#apptsx)
3. [Screens - Telas do Aplicativo](#screens)
4. [Utils - Utilitários](#utils)
5. [Fluxo de Dados](#fluxo-de-dados)

---

## Visão Geral

O **Ariela Lash App** é um aplicativo de gerenciamento de salão de beleza focado em agendamentos de alongamento de cílios. O app permite:
- Agendar clientes em horários específicos
- Gerenciar cadastro de clientes
- Enviar notificações de lembrete
- Visualizar próximos atendimentos

**Tecnologias Utilizadas:**
- React Native 0.81.5
- Expo SDK 54
- TypeScript 5.9.2
- SQLite (com fallback para AsyncStorage)
- React Navigation
- Expo Notifications

---

## App.tsx

### Propósito
Arquivo raiz que configura a navegação principal do aplicativo.

### Estrutura

```typescript
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
```

**Imports Principais:**
- `NavigationContainer`: Container principal de navegação
- `createBottomTabNavigator`: Cria navegação por abas na parte inferior
- `Ionicons`: Biblioteca de ícones

### Componente Principal

```typescript
export default function App() {
  const [loading, setLoading] = useState(true);
```

**Estados:**
- `loading`: Controla se o app está carregando (inicialização do banco de dados)

### Inicialização

```typescript
useEffect(() => {
  async function inicializar() {
    await initDatabase();
    await NotificationService.configure();
    setLoading(false);
  }
  inicializar();
}, []);
```

**O que acontece:**
1. `initDatabase()`: Cria tabelas no SQLite (ou configura AsyncStorage)
2. `NotificationService.configure()`: Solicita permissões de notificação
3. `setLoading(false)`: Remove tela de carregamento

### Navegação por Abas

```typescript
<Tab.Navigator
  screenOptions={({ route }) => ({
    tabBarIcon: ({ focused, color, size }) => {
      let iconName;
      if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
      // ...
    }
  })}
>
```

**3 Abas Configuradas:**

1. **Home** (Início)
   - Ícone: 🏠
   - Cor ativa: #E07A9D (rosa)
   - Mostra próximos atendimentos

2. **Agenda** (Agendamento)
   - Ícone: 📅
   - Calendário interativo
   - Lista de horários disponíveis

3. **Clientes**
   - Ícone: 👥
   - Lista de todos os clientes cadastrados
   - CRUD completo

### Estilos

```typescript
tabBarActiveTintColor: '#E07A9D',
tabBarInactiveTintColor: '#B8B8B8',
```

**Paleta de Cores:**
- Rosa principal: `#E07A9D`
- Cinza inativo: `#B8B8B8`
- Fundo: `#FFF9FB`

---

## Screens

## 1. HomeScreen.js

### Propósito
Tela inicial que exibe os próximos atendimentos do dia e botões de redes sociais.

### Estrutura de Dados

```javascript
state = {
  agendamentos: [],  // Lista de agendamentos próximos
  loading: true      // Estado de carregamento
}
```

### Ciclo de Vida

#### useFocusEffect (Hook de Navegação)

```javascript
useFocusEffect(
  React.useCallback(() => {
    loadAgendamentos();
  }, [])
);
```

**Por que usar useFocusEffect?**
- Recarrega dados toda vez que a tela ganha foco
- Garante que lista esteja sempre atualizada
- Útil quando volta de outras telas

### Funções Principais

#### 1. loadAgendamentos()

```javascript
async function loadAgendamentos() {
  const todos = await getAllAgendamentos();
  const hoje = new Date().toISOString().split('T')[0];
  
  const proximos = todos.filter((a) => {
    const [dataAg] = (a.data_hora || '').split(' ');
    return dataAg >= hoje;
  });
  
  setAgendamentos(proximos.slice(0, 10));
}
```

**Lógica:**
1. Busca TODOS os agendamentos do banco
2. Filtra apenas futuros (data >= hoje)
3. Limita a 10 resultados
4. Ordena por data

#### 2. abrirInstagram()

```javascript
const url = 'https://www.instagram.com/arielalashdesigner';
Linking.openURL(url);
```

**Comportamento:**
- Tenta abrir app Instagram instalado
- Se falhar, abre navegador

### Renderização

```javascript
<FlatList
  data={agendamentos}
  renderItem={renderAgendamento}
  keyExtractor={(item) => String(item.id)}
/>
```

**FlatList vs ScrollView:**
- FlatList é otimizada para listas longas
- Renderiza apenas itens visíveis (lazy loading)
- Melhor performance

### Card de Agendamento

```javascript
function renderAgendamento({ item }) {
  const [data, hora] = (item.data_hora || '').split(' ');
  const horaFormatada = hora ? hora.slice(0, 5) : '';
  
  return (
    <View style={styles.card}>
      <Text style={styles.nome}>{item.nome}</Text>
      <Text style={styles.data}>{data} às {horaFormatada}</Text>
      <Text style={styles.procedimento}>{item.procedimento}</Text>
    </View>
  );
}
```

**Formatação de Data:**
- `data_hora` vem como "2025-11-17 08:30:00"
- Split separa: `["2025-11-17", "08:30:00"]`
- `slice(0, 5)` pega apenas "08:30"

---

## 2. AgendaScreen.js

### Propósito
Tela de agendamento com calendário interativo e lista de horários.

### Estado Completo

```javascript
state = {
  dataSelecionada: '2025-11-17',        // Data escolhida no calendário
  agendamentos: {},                      // Mapa: { "2025-11-17": { "08:30": {...} } }
  clientes: [],                          // Lista de todos os clientes
  searchQuery: '',                       // Texto da busca de clientes
  
  // Modal de agendamento
  promptVisible: false,                  // Mostra/esconde modal
  promptNome: '',                        // Nome digitado
  promptHorario: '08:30',                // Horário selecionado
  selectedClientId: null,                // ID do cliente selecionado
  selectedClientName: '',                // Nome do cliente selecionado
  showNewClientForm: false,              // Mostra formulário de novo cliente
  newClientPhone: '',                    // Telefone do novo cliente
  
  // Tipo de serviço
  selectedProcedure: 'Alongamento de Cílios',
  serviceTypes: ['Alongamento de Cílios', 'Refill', 'Remoção', 'Higienização']
}
```

### Estrutura de Dados: agendamentos

**Formato:**
```javascript
{
  "2025-11-17": {
    "08:30": { id: 1, cliente_id: 5, cliente: "Maria", procedimento: "Alongamento" },
    "09:00": { id: 2, cliente_id: 3, cliente: "João", procedimento: "Refill" }
  },
  "2025-11-18": {
    "10:00": { id: 3, cliente_id: 5, cliente: "Maria", procedimento: "Refill" }
  }
}
```

**Por que esse formato?**
- Acesso rápido: `agendamentos[data][hora]`
- Complexidade O(1) para verificar se horário está ocupado
- Facilita renderização de lista de horários

### Função: carregarDados()

```javascript
async carregarDados() {
  const rows = await getAllAgendamentos();
  const { getClientes } = await import('../utils/database');
  const clientes = await getClientes();

  // Transformar array em mapa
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
    };
  });

  this.setState({ agendamentos: map, clientes });
}
```

**Transformação de Dados:**

Entrada (array do banco):
```javascript
[
  { id: 1, cliente_id: 5, nome: "Maria", data_hora: "2025-11-17 08:30:00", procedimento: "Alongamento" },
  { id: 2, cliente_id: 3, nome: "João", data_hora: "2025-11-17 09:00:00", procedimento: "Refill" }
]
```

Saída (mapa otimizado):
```javascript
{
  "2025-11-17": {
    "08:30": { id: 1, cliente_id: 5, cliente: "Maria", procedimento: "Alongamento" },
    "09:00": { id: 2, cliente_id: 3, cliente: "João", procedimento: "Refill" }
  }
}
```

### Função: gerarHorarios()

```javascript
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
```

**Lógica de Horários:**
- Inicia às 8h30 (primeira cliente do dia)
- Intervalos de 30 minutos
- Último horário: 18:00
- Resultado: `["08:30", "09:00", "09:30", ..., "18:00"]`

**padStart(2, '0'):**
- Garante 2 dígitos
- `8` vira `"08"`
- `9` vira `"09"`

### Função: confirmarAgendamento()

```javascript
async confirmarAgendamento() {
  const { selectedClientId, promptNome, newClientPhone, showNewClientForm } = this.state;
  
  // Validação 1: Verificar se tem nome
  if (!promptNome.trim()) {
    Alert.alert('Erro', 'Digite o nome do cliente.');
    return;
  }

  let clienteId = selectedClientId;
  let clienteNome = promptNome.trim();

  // Criar novo cliente se necessário
  if (showNewClientForm) {
    const novoId = await addCliente(clienteNome, newClientPhone, JSON.stringify([{
      data: new Date().toISOString().split('T')[0],
      procedimento: 'Novo cliente'
    }]));
    clienteId = novoId;
  }
  // Ou buscar cliente existente
  else if (!clienteId) {
    const existente = await getClienteByName(clienteNome);
    if (existente) clienteId = existente.id;
    else {
      const novoId = await addCliente(clienteNome, '', JSON.stringify([{
        data: new Date().toISOString().split('T')[0],
        procedimento: 'Cliente rápido'
      }]));
      clienteId = novoId;
    }
  }

  // Salvar agendamento
  const dataHoraStr = `${dataSelecionada} ${promptHorario}:00`;
  await addAgendamento(clienteId, dataHoraStr, selectedProcedure, 60);

  // Agendar notificação (15 min antes)
  const dataHora = new Date(`${dataSelecionada}T${promptHorario}`);
  NotificationService.agendarNotificacao(dataHora, clienteNome, 15);

  await this.carregarDados();
  this.setState({ promptVisible: false, promptNome: '', promptHorario: null });
  Alert.alert('Sucesso', `Agendado para ${promptHorario}!`);
}
```

**Fluxo de Decisão:**

```
Usuário confirma agendamento
  ↓
Tem nome? → NÃO → Mostrar erro
  ↓ SIM
Está criando novo cliente? → SIM → Criar cliente com telefone
  ↓ NÃO
Cliente já está selecionado? → SIM → Usar ID existente
  ↓ NÃO
Buscar cliente por nome
  ↓
Existe? → SIM → Usar ID encontrado
  ↓ NÃO
Criar cliente rápido (sem telefone)
  ↓
Salvar agendamento no banco
  ↓
Agendar notificação
  ↓
Recarregar dados
  ↓
Fechar modal
```

### Calendário React Native Calendars

```javascript
<Calendar
  onDayPress={(day) => this.setState({ dataSelecionada: day.dateString })}
  markedDates={markedDates}
  theme={{
    selectedDayBackgroundColor: '#F4A7B9',
    todayTextColor: '#E07A9D',
    arrowColor: '#E07A9D',
    monthTextColor: '#E07A9D',
  }}
/>
```

**markedDates (dias marcados):**
```javascript
{
  "2025-11-17": { 
    selected: true,           // Dia selecionado
    selectedColor: '#F4A7B9', // Cor do círculo
    marked: true,             // Tem marcador (ponto)
    dotColor: '#E07A9D'       // Cor do ponto
  }
}
```

### Lista de Horários com ScrollView

```javascript
<ScrollView style={styles.scrollHorarios}>
  {horarios.map((horario) => {
    const ag = agendamentosDoDia[horario];
    return (
      <TouchableOpacity
        key={horario}
        style={[styles.slot, ag ? styles.slotOcupado : null]}
        onPress={() => (ag ? null : this.abrirPrompt(horario))}
        onLongPress={() => (ag ? this.confirmarCancelarAgendamento(ag) : null)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <Text style={ag ? styles.textoOcupado : styles.textoLivre}>
              {horario}
            </Text>
            {ag && <Text style={styles.clienteAgendado}>{ag.cliente}</Text>}
          </View>
          {ag && (
            <TouchableOpacity onPress={() => this.confirmarCancelarAgendamento(ag)}>
              <Ionicons name="trash" size={18} color="#8A2A5E" />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  })}
</ScrollView>
```

**Comportamento dos Slots:**
- **Horário vazio:** 1 toque → Abre modal de agendamento
- **Horário ocupado:** 1 toque → Nada / Toque longo → Confirma cancelamento
- **Ícone lixeira:** Toque → Cancela agendamento

### Modal de Seleção de Cliente

```javascript
<Modal visible={promptVisible} transparent animationType="slide">
  {/* Busca de clientes */}
  <TextInput
    placeholder="🔍 Buscar cliente..."
    value={this.state.searchQuery}
    onChangeText={(text) => this.setState({ searchQuery: text })}
  />
  
  {/* Lista de clientes filtrados */}
  <ScrollView>
    {clientes
      .filter(c => {
        const query = this.state.searchQuery.toLowerCase();
        if (!query) return true;
        return c.nome.toLowerCase().includes(query) || 
               c.telefone.toLowerCase().includes(query);
      })
      .map((c) => (
        <TouchableOpacity onPress={() => selecionarCliente(c)}>
          <Text>{c.nome}</Text>
          <Text>{c.telefone}</Text>
        </TouchableOpacity>
      ))
    }
  </ScrollView>
  
  {/* Botão adicionar novo cliente */}
  <TouchableOpacity onPress={() => this.setState({ showNewClientForm: true })}>
    <Text>+ Adicionar novo cliente</Text>
  </TouchableOpacity>
  
  {/* Formulário condicional */}
  {showNewClientForm && (
    <>
      <TextInput placeholder="Nome" value={promptNome} />
      <TextInput placeholder="Telefone" value={newClientPhone} />
    </>
  )}
  
  {/* Seleção de tipo de serviço */}
  <View style={{ flexDirection: 'row' }}>
    {serviceTypes.map(s => (
      <TouchableOpacity onPress={() => this.setState({ selectedProcedure: s })}>
        <Text>{s}</Text>
      </TouchableOpacity>
    ))}
  </View>
</Modal>
```

**Fluxo do Modal:**

1. Usuário clica em horário vazio → Modal abre
2. Pode buscar cliente existente → Seleciona da lista
3. Ou clicar "Adicionar novo" → Formulário aparece
4. Escolhe tipo de serviço (Alongamento, Refill, etc)
5. Confirma → Cliente é salvo (se novo) + Agendamento é criado

---

## 3. ClientesScreen.js

### Propósito
Gerenciamento completo de clientes (CRUD).

### Estado

```javascript
state = {
  nome: '',                    // Campo de cadastro
  telefone: '',                // Campo de cadastro
  clientes: [],                // Lista carregada do banco
  searchQuery: '',             // Busca de clientes
  
  // Modal de detalhes
  detailVisible: false,        // Mostra modal
  detailClient: null,          // Cliente selecionado
  detailAppointments: [],      // Agendamentos deste cliente
  
  // Modo de edição
  editMode: false,             // true = editando, false = visualizando
  editNome: '',                // Nome sendo editado
  editTelefone: '',            // Telefone sendo editado
}
```

### Função: parseHistorico()

```javascript
parseHistorico(historico) {
  try {
    if (typeof historico === 'string') return JSON.parse(historico);
    if (Array.isArray(historico)) return historico;
  } catch (e) {
    console.warn('Erro parseando histórico:', e);
  }
  return [];
}
```

**Por que precisa disso?**
- Histórico é salvo como JSON string no banco: `"[{\"data\":\"2025-11-17\",\"procedimento\":\"Novo cliente\"}]"`
- Às vezes já vem parseado (array)
- Precisa ser array para mapear na interface

### Função: adicionarCliente()

```javascript
async adicionarCliente() {
  // Validação
  if (!this.state.nome.trim()) {
    Alert.alert('Erro', 'Por favor, digite o nome do cliente.');
    return;
  }

  const novoCliente = {
    nome: this.state.nome.trim(),
    telefone: this.state.telefone.trim(),
    historico: [{
      data: new Date().toISOString().split('T')[0],
      procedimento: 'Novo cliente'
    }],
  };

  // Salvar no banco
  const newId = await addCliente(
    novoCliente.nome,
    novoCliente.telefone,
    JSON.stringify(novoCliente.historico)
  );
  
  // Limpar campos
  this.setState({ nome: '', telefone: '' });
  
  // Recarregar lista
  await this.carregarClientes();
  
  Alert.alert('Sucesso', 'Cliente adicionado com sucesso!');
}
```

**Trim():**
- Remove espaços no início e fim
- "  Maria  " → "Maria"
- Evita nomes vazios ou só com espaços

### Renderização de Card de Cliente

```javascript
renderCliente({ item }) {
  const historico = this.parseHistorico(item.historico);
  const ultimo = historico.length > 0 
    ? historico[historico.length - 1]?.data 
    : '-';
  
  const telefoneTexto = item.telefone && item.telefone.trim() 
    ? item.telefone 
    : 'Sem telefone';

  return (
    <TouchableOpacity onPress={() => this.abrirDetalhesCliente(item)}>
      <View style={styles.cardCliente}>
        <Text style={styles.nomeCliente}>{item.nome}</Text>
        <Text style={{ color: item.telefone ? '#333' : '#999' }}>
          📞 {telefoneTexto}
        </Text>
        <Text>Último: {ultimo}</Text>
      </View>
    </TouchableOpacity>
  );
}
```

**Lógica do "Último":**
- `historico[historico.length - 1]` pega último item do array
- `?.data` usa optional chaining (não quebra se undefined)
- Se não tiver histórico, mostra "-"

### FlatList com Filtro

```javascript
<FlatList
  data={this.state.clientes.filter(cliente => {
    const query = this.state.searchQuery.toLowerCase();
    if (!query) return true;  // Sem busca, mostra todos
    
    const nome = (cliente.nome || '').toLowerCase();
    const telefone = (cliente.telefone || '').toLowerCase();
    
    return nome.includes(query) || telefone.includes(query);
  })}
  renderItem={this.renderCliente.bind(this)}
  keyExtractor={(item) => String(item.id)}
/>
```

**Como funciona o filtro:**
1. Usuário digita "Maria"
2. `searchQuery` vira "maria"
3. Para cada cliente:
   - Converte nome para minúsculo: "Maria Silva" → "maria silva"
   - Verifica se contém "maria": true
   - Cliente passa no filtro
4. FlatList renderiza apenas clientes filtrados

### Modal de Detalhes do Cliente

```javascript
<Modal visible={this.state.detailVisible}>
  <View>
    {/* Informações do cliente */}
    <Text>Nome: {detailClient?.nome}</Text>
    <Text>Telefone: {detailClient?.telefone}</Text>
    
    {/* Histórico */}
    <Text>Histórico</Text>
    {parseHistorico(detailClient?.historico).map((h, idx) => (
      <View key={idx}>
        <Text>{h.data} — {h.procedimento}</Text>
      </View>
    ))}
    
    {/* Agendamentos */}
    <Text>Agendamentos e serviços</Text>
    {detailAppointments.map((a) => (
      <View key={a.id}>
        <Text>{a.data_hora} — {a.procedimento} ({a.duracao} min)</Text>
      </View>
    ))}
    
    {/* Modo de edição */}
    {editMode ? (
      <>
        <TextInput value={editNome} onChangeText={...} />
        <TextInput value={editTelefone} onChangeText={...} />
        <TouchableOpacity onPress={salvarEdicao}>
          <Text>Salvar</Text>
        </TouchableOpacity>
      </>
    ) : (
      <>
        <TouchableOpacity onPress={() => this.setState({ editMode: true })}>
          <Text>Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={confirmarExcluirCliente}>
          <Text>Excluir cliente</Text>
        </TouchableOpacity>
      </>
    )}
  </View>
</Modal>
```

### Função: abrirDetalhesCliente()

```javascript
async abrirDetalhesCliente(cliente) {
  // Buscar agendamentos deste cliente
  const appts = await getAgendamentosByClient(cliente.id);
  
  this.setState({
    detailVisible: true,
    detailClient: cliente,
    detailAppointments: appts || [],
    editMode: false,
    editNome: cliente.nome || '',
    editTelefone: cliente.telefone || '',
  });
}
```

### Função: salvarEdicao()

```javascript
async salvarEdicao() {
  const { detailClient, editNome, editTelefone } = this.state;
  
  // Validação
  if (!editNome.trim()) {
    Alert.alert('Erro', 'Nome não pode ficar vazio.');
    return;
  }
  
  // Atualizar no banco
  const ok = await updateCliente(
    detailClient.id,
    editNome.trim(),
    editTelefone.trim(),
    typeof detailClient.historico === 'string'
      ? detailClient.historico
      : JSON.stringify(detailClient.historico)
  );
  
  if (ok) {
    await this.carregarClientes();
    
    // Atualizar cliente no modal
    const updated = (await getClientes()).find(c => c.id === detailClient.id);
    this.setState({
      detailClient: updated,
      editMode: false,
      editNome: '',
      editTelefone: ''
    });
    
    Alert.alert('Salvo', 'Cliente atualizado com sucesso.');
  }
}
```

### Função: confirmarExcluirCliente()

```javascript
async confirmarExcluirCliente() {
  const cliente = this.state.detailClient;
  
  Alert.alert(
    'Excluir cliente',
    `Tem certeza que deseja excluir ${cliente.nome}? Essa ação também removerá os agendamentos relacionados.`,
    [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          const ok = await deleteCliente(cliente.id);
          if (ok) {
            await this.carregarClientes();
            this.fecharDetalhes();
            Alert.alert('Removido', 'Cliente removido com sucesso.');
          }
        }
      }
    ]
  );
}
```

**Alert.alert com confirmação:**
- Mostra diálogo nativo do sistema
- 2 botões: Cancelar e Excluir
- `style: 'destructive'` deixa botão vermelho (iOS)

---

## Utils

## 1. database.js

### Propósito
Camada de abstração do banco de dados SQLite com fallback para AsyncStorage.

### Estrutura Geral

```javascript
import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';

let db = null;
let usingFallback = false;
const DB_NAME = 'ariela_lash.db';
```

**Por que fallback?**
- Expo Go não suporta SQLite persistente
- AsyncStorage funciona em Expo Go
- Aplicativo real usa SQLite
- Código detecta automaticamente qual usar

### Funções Helper de AsyncStorage

```javascript
async function getStorageItem(key, defaultValue = []) {
  try {
    const str = await AsyncStorage.getItem(key);
    if (!str) return defaultValue;
    return JSON.parse(str);
  } catch (e) {
    console.warn(`Erro ao ler ${key}:`, e);
    return defaultValue;
  }
}

async function setStorageItem(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`Erro ao salvar ${key}:`, e);
    return false;
  }
}
```

**AsyncStorage:**
- Armazena apenas strings
- Precisa `JSON.stringify()` para salvar objetos
- Precisa `JSON.parse()` para ler objetos

### Inicialização do Banco

```javascript
// Tentar abrir SQLite
if (SQLite && typeof SQLite.openDatabase === 'function') {
  try {
    db = SQLite.openDatabase(DB_NAME);
  } catch (e) {
    console.warn('Erro ao abrir expo-sqlite:', e);
    db = null;
  }
}

// Se falhou, usar fallback
if (!db) {
  usingFallback = true;
  db = {
    transaction(cb) {
      const tx = {
        executeSql(_sql, _params, success) {
          const result = {
            rows: { length: 0, item: () => null },
            rowsAffected: 0,
            insertId: undefined
          };
          if (typeof success === 'function') success(tx, result);
        }
      };
      cb(tx);
    }
  };
}
```

**Objeto db falso:**
- Implementa mesma interface do SQLite
- Não faz nada de verdade
- Evita que app quebre

### Função: executeSqlAsync()

```javascript
function executeSqlAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql(
          sql,
          params,
          (_tx, result) => resolve(result),
          (_tx, err) => reject(err)
        );
      },
      (err) => reject(err)
    );
  });
}
```

**Por que Promise?**
- SQLite usa callbacks antigos
- Promises permitem usar `async/await`
- Código fica mais limpo

**Exemplo de uso:**
```javascript
// Modo antigo (callback hell)
db.transaction((tx) => {
  tx.executeSql('SELECT * FROM clientes', [], (tx, result) => {
    console.log(result.rows);
  });
});

// Modo novo (async/await)
const result = await executeSqlAsync('SELECT * FROM clientes');
console.log(result.rows);
```

### Função: initDatabase()

```javascript
export async function initDatabase() {
  if (usingFallback) {
    if (AsyncStorage) {
      await AsyncStorage.getItem('@arl_clients').then(v => {
        if (v === null) AsyncStorage.setItem('@arl_clients', '[]');
      });
      await AsyncStorage.getItem('@arl_agendamentos').then(v => {
        if (v === null) AsyncStorage.setItem('@arl_agendamentos', '[]');
      });
    }
    console.log('[DB] Usando AsyncStorage (fallback).');
    return;
  }

  await executeSqlAsync(`
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      telefone TEXT,
      historico TEXT
    );
  `);

  await executeSqlAsync(`
    CREATE TABLE IF NOT EXISTS agendamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER,
      data_hora TEXT NOT NULL,
      procedimento TEXT,
      duracao INTEGER,
      FOREIGN KEY(cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
    );
  `);
}
```

**Estrutura das Tabelas:**

**Tabela clientes:**
| Campo      | Tipo    | Descrição                           |
|------------|---------|-------------------------------------|
| id         | INTEGER | Chave primária, auto-incremento     |
| nome       | TEXT    | Nome do cliente (obrigatório)       |
| telefone   | TEXT    | Telefone (opcional)                 |
| historico  | TEXT    | JSON string com array de histórico  |

**Tabela agendamentos:**
| Campo        | Tipo    | Descrição                        |
|--------------|---------|----------------------------------|
| id           | INTEGER | Chave primária, auto-incremento  |
| cliente_id   | INTEGER | FK para clientes.id              |
| data_hora    | TEXT    | "2025-11-17 08:30:00"            |
| procedimento | TEXT    | "Alongamento de Cílios"          |
| duracao      | INTEGER | Duração em minutos (60)          |

**ON DELETE CASCADE:**
- Se cliente é deletado, seus agendamentos também são
- Mantém integridade do banco

### CRUD: Clientes

#### addCliente()

```javascript
export async function addCliente(nome, telefone, historicoText = '[]') {
  if (usingFallback) {
    const list = await getStorageItem('@arl_clients');
    const id = Date.now();  // ID único baseado em timestamp
    list.push({ id, nome, telefone, historico: historicoText });
    await setStorageItem('@arl_clients', list);
    return id;
  }

  const res = await executeSqlAsync(
    'INSERT INTO clientes (nome, telefone, historico) VALUES (?, ?, ?);',
    [nome, telefone, historicoText]
  );
  return res.insertId;
}
```

**Prepared Statements (?):**
- Previne SQL Injection
- `?` é substituído por valores do array
- Valores são escapados automaticamente

**Exemplo:**
```javascript
// ERRADO (vulnerável a SQL injection)
const sql = `INSERT INTO clientes (nome) VALUES ('${nome}')`;

// CERTO (seguro)
const sql = 'INSERT INTO clientes (nome) VALUES (?)';
executeSqlAsync(sql, [nome]);
```

#### getClientes()

```javascript
export async function getClientes() {
  if (usingFallback) {
    return await getStorageItem('@arl_clients');
  }

  const res = await executeSqlAsync('SELECT * FROM clientes ORDER BY nome ASC;');
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) {
    rows.push(res.rows.item(i));
  }
  return rows;
}
```

**Por que o loop?**
- `res.rows` não é array normal
- É objeto SQLiteResult com método `.item(index)`
- Precisa converter para array normal

#### getClienteByName()

```javascript
export async function getClienteByName(nome) {
  if (usingFallback) {
    const clients = await getClientes();
    return clients.find((c) => c.nome === nome) || null;
  }

  const res = await executeSqlAsync(
    'SELECT * FROM clientes WHERE nome = ? LIMIT 1;',
    [nome]
  );
  
  if (res.rows.length > 0) return res.rows.item(0);
  return null;
}
```

**LIMIT 1:**
- Otimização: para na primeira correspondência
- Retorna apenas 1 resultado

#### updateCliente()

```javascript
export async function updateCliente(id, nome, telefone, historicoText = '') {
  if (usingFallback) {
    const list = await getStorageItem('@arl_clients');
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    list[idx] = { ...list[idx], nome, telefone, historico: historicoText };
    return await setStorageItem('@arl_clients', list);
  }

  const res = await executeSqlAsync(
    'UPDATE clientes SET nome = ?, telefone = ?, historico = ? WHERE id = ?;',
    [nome, telefone, historicoText, id]
  );
  return res.rowsAffected > 0;
}
```

**rowsAffected:**
- Quantidade de linhas modificadas
- `> 0` significa sucesso
- `= 0` significa que ID não existe

#### deleteCliente()

```javascript
export async function deleteCliente(id) {
  if (usingFallback) {
    const list = await getStorageItem('@arl_clients');
    const filtrado = list.filter((c) => c.id !== id);
    if (filtrado.length === list.length) return false;  // Não encontrou
    await setStorageItem('@arl_clients', filtrado);
    
    // Deletar agendamentos deste cliente
    const ags = await getStorageItem('@arl_agendamentos');
    const agsLimpos = ags.filter((a) => a.cliente_id !== id);
    await setStorageItem('@arl_agendamentos', agsLimpos);
    return true;
  }

  const res = await executeSqlAsync('DELETE FROM clientes WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}
```

**Fallback precisa deletar manualmente:**
- AsyncStorage não tem ON DELETE CASCADE
- Precisa filtrar agendamentos relacionados
- SQLite faz isso automaticamente

### CRUD: Agendamentos

#### addAgendamento()

```javascript
export async function addAgendamento(cliente_id, data_hora, procedimento = 'Alongamento de Cílios', duracao = 60) {
  if (usingFallback) {
    const list = await getStorageItem('@arl_agendamentos');
    const id = Date.now();
    
    // Buscar nome do cliente
    const clientes = await getStorageItem('@arl_clients');
    const cliente = clientes.find((c) => c.id === cliente_id);
    const nome = cliente ? cliente.nome : '';
    
    list.push({ id, cliente_id, data_hora, procedimento, duracao, nome });
    await setStorageItem('@arl_agendamentos', list);
    return id;
  }

  const res = await executeSqlAsync(
    'INSERT INTO agendamentos (cliente_id, data_hora, procedimento, duracao) VALUES (?, ?, ?, ?);',
    [cliente_id, data_hora, procedimento, duracao]
  );
  return res.insertId;
}
```

#### getAllAgendamentos()

```javascript
export async function getAllAgendamentos() {
  if (usingFallback) {
    return await getStorageItem('@arl_agendamentos');
  }

  const res = await executeSqlAsync(`
    SELECT 
      a.id,
      a.cliente_id,
      a.data_hora,
      a.procedimento,
      a.duracao,
      c.nome
    FROM agendamentos a
    LEFT JOIN clientes c ON a.cliente_id = c.id
    ORDER BY a.data_hora ASC;
  `);
  
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) {
    rows.push(res.rows.item(i));
  }
  return rows;
}
```

**LEFT JOIN:**
- Combina tabelas agendamentos e clientes
- Traz nome do cliente junto com agendamento
- Evita múltiplas queries

**Exemplo de resultado:**
```javascript
[
  {
    id: 1,
    cliente_id: 5,
    data_hora: "2025-11-17 08:30:00",
    procedimento: "Alongamento de Cílios",
    duracao: 60,
    nome: "Maria Silva"
  }
]
```

#### getAgendamentosByClient()

```javascript
export async function getAgendamentosByClient(cliente_id) {
  if (usingFallback) {
    const all = await getStorageItem('@arl_agendamentos');
    return all.filter((a) => a.cliente_id === cliente_id);
  }

  const res = await executeSqlAsync(
    'SELECT * FROM agendamentos WHERE cliente_id = ? ORDER BY data_hora ASC;',
    [cliente_id]
  );
  
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) {
    rows.push(res.rows.item(i));
  }
  return rows;
}
```

#### deleteAgendamento()

```javascript
export async function deleteAgendamento(id) {
  if (usingFallback) {
    const list = await getStorageItem('@arl_agendamentos');
    const filtrado = list.filter((a) => a.id !== id);
    if (filtrado.length === list.length) return false;
    await setStorageItem('@arl_agendamentos', filtrado);
    return true;
  }

  const res = await executeSqlAsync('DELETE FROM agendamentos WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}
```

---

## 2. PushNotification.js

### Propósito
Gerenciar notificações locais agendadas.

### Estrutura

```javascript
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
```

**Bibliotecas:**
- `expo-notifications`: API de notificações
- `expo-device`: Detecta se é dispositivo real
- `expo-constants`: Informações do ambiente (Expo Go vs standalone)

### Configuração de Handler

```javascript
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,      // Mostra banner
    shouldPlaySound: true,       // Toca som
    shouldSetBadge: false,       // Não adiciona badge no ícone
  }),
});
```

**Quando é chamado:**
- App em foreground (aberto)
- Notificação chega
- Handler decide como mostrar

### Função: configure()

```javascript
async function configure() {
  try {
    // Verificar se é dispositivo real
    if (!Device.isDevice) {
      console.warn('[Notification] Notificações só funcionam em dispositivos reais.');
      return;
    }

    // Verificar se não é Expo Go
    if (Constants.appOwnership === 'expo') {
      console.warn('[Notification] Notificações limitadas no Expo Go.');
      return;
    }

    // Solicitar permissões
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.warn('[Notification] Permissão negada.');
      return;
    }
    
    console.log('[Notification] Configurado com sucesso.');
  } catch (e) {
    console.warn('[Notification] Erro ao configurar:', e);
  }
}
```

**Fluxo de Permissões:**

```
Verificar permissão atual
  ↓
Já tem? → SIM → OK
  ↓ NÃO
Solicitar permissão ao usuário
  ↓
Diálogo nativo aparece
  ↓
Usuário aceita? → SIM → OK
  ↓ NÃO
Notificações não funcionarão
```

### Função: agendarNotificacao()

```javascript
async function agendarNotificacao(dataHora, nomeCliente, minutosAntes = 15) {
  try {
    // Calcular horários
    const agora = new Date();
    const horarioAtendimento = new Date(dataHora);
    const horarioNotificacao = new Date(horarioAtendimento.getTime() - minutosAntes * 60 * 1000);
    
    // Verificar se já passou
    if (horarioNotificacao <= agora) {
      console.warn('[Notification] Horário já passou.');
      return;
    }

    // Formatar data/hora
    const dataFormatada = horarioAtendimento.toLocaleDateString('pt-BR');
    const horaFormatada = horarioAtendimento.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    });

    // NOTIFICAÇÃO 1: Confirmação imediata
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '✅ Agendamento Confirmado',
        body: `Cliente: ${nomeCliente}\nData: ${dataFormatada}\nHorário: ${horaFormatada}`,
        sound: true,
      },
      trigger: { seconds: 2 },  // 2 segundos depois
    });

    // NOTIFICAÇÃO 2: Lembrete 15min antes
    const segundosAteNotificacao = Math.floor((horarioNotificacao - agora) / 1000);
    
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Atendimento em 15 minutos!',
        body: `Cliente: ${nomeCliente}\nHorário: ${horaFormatada}\n\n💬 Lembre-se de confirmar com a cliente!`,
        sound: true,
      },
      trigger: { seconds: segundosAteNotificacao },
    });
    
    console.log('[Notification] 2 notificações agendadas.');
  } catch (e) {
    console.warn('[Notification] Erro ao agendar:', e);
  }
}
```

**Cálculo de Tempo:**

```javascript
// Exemplo: Atendimento às 10:00
const horarioAtendimento = new Date('2025-11-17T10:00:00');

// 15 minutos = 15 * 60 * 1000 milissegundos = 900000ms
const horarioNotificacao = new Date(horarioAtendimento.getTime() - 900000);
// Resultado: 09:45

// Tempo até a notificação
const agora = new Date();  // 08:00
const diferenca = horarioNotificacao - agora;  // 1h45min = 6300000ms
const segundos = diferenca / 1000;  // 6300 segundos
```

**Duas Notificações:**

1. **Imediata (2s):**
   - Confirma que agendamento foi salvo
   - Mostra detalhes completos
   - Usuário tem registro instantâneo

2. **Lembrete (15min antes):**
   - Avisa que atendimento está próximo
   - Tempo para preparar
   - Lembrete para confirmar com cliente

### Formato das Notificações

**Notificação de Confirmação:**
```
┌─────────────────────────────────┐
│ ✅ Agendamento Confirmado       │
│                                 │
│ Cliente: Maria Silva            │
│ Data: 17/11/2025                │
│ Horário: 10:00                  │
└─────────────────────────────────┘
```

**Notificação de Lembrete:**
```
┌─────────────────────────────────┐
│ ⏰ Atendimento em 15 minutos!   │
│                                 │
│ Cliente: Maria Silva            │
│ Horário: 10:00                  │
│                                 │
│ 💬 Lembre-se de confirmar com   │
│ a cliente!                      │
└─────────────────────────────────┘
```

---

## Fluxo de Dados

### 1. Ciclo de Vida do Agendamento

```
Usuário abre app
  ↓
App.tsx → initDatabase()
  ↓
Tabelas são criadas (ou AsyncStorage inicializado)
  ↓
HomeScreen carrega → getAllAgendamentos()
  ↓
Exibe próximos 10 atendimentos
  ↓
Usuário navega para Agenda
  ↓
AgendaScreen carrega → carregarDados()
  ↓
Busca todos agendamentos + todos clientes
  ↓
Transforma em mapa { data: { hora: {...} } }
  ↓
Renderiza calendário e lista de horários
  ↓
Usuário clica em horário vazio
  ↓
Modal abre com lista de clientes
  ↓
Usuário seleciona cliente (ou cria novo)
  ↓
Escolhe tipo de serviço
  ↓
Confirma → confirmarAgendamento()
  ↓
Se cliente novo:
  → addCliente() → Retorna ID
Se cliente existente:
  → Usa ID já conhecido
  ↓
addAgendamento(cliente_id, data_hora, procedimento, 60)
  ↓
Agendamento salvo no banco
  ↓
agendarNotificacao(dataHora, nome, 15)
  ↓
Duas notificações são agendadas no sistema
  ↓
carregarDados() → Recarrega tela
  ↓
Horário agora aparece ocupado
  ↓
Modal fecha
  ↓
HomeScreen recebe foco → useFocusEffect
  ↓
loadAgendamentos() → Lista atualizada
```

### 2. Ciclo de Vida do Cliente

```
Usuário navega para Clientes
  ↓
ClientesScreen carrega → carregarClientes()
  ↓
getClientes() → Busca todos do banco
  ↓
Renderiza lista com FlatList
  ↓
Usuário digita nome e telefone
  ↓
Clica "Adicionar Cliente"
  ↓
adicionarCliente()
  ↓
Valida nome (não pode ser vazio)
  ↓
addCliente(nome, telefone, JSON.stringify([{...}]))
  ↓
Cliente salvo no banco com histórico inicial
  ↓
carregarClientes() → Recarrega lista
  ↓
Cliente aparece na lista
  ↓
Usuário clica no card do cliente
  ↓
abrirDetalhesCliente(cliente)
  ↓
getAgendamentosByClient(cliente.id)
  ↓
Modal abre com:
  - Dados do cliente
  - Histórico parseado
  - Agendamentos deste cliente
  ↓
Usuário clica "Editar"
  ↓
editMode = true → Formulário aparece
  ↓
Altera nome/telefone
  ↓
Clica "Salvar" → salvarEdicao()
  ↓
updateCliente(id, nome, telefone, historico)
  ↓
Banco atualizado
  ↓
carregarClientes() → Lista atualizada
  ↓
Modal atualiza com novos dados
```

### 3. Fluxo de Notificações

```
Agendamento criado
  ↓
agendarNotificacao(dataHora, nome, 15)
  ↓
Calcula horário da notificação (15min antes)
  ↓
Agenda 2 notificações no sistema operacional:
  1. Imediata (2s): Confirmação
  2. Futura (15min antes): Lembrete
  ↓
App pode ser fechado
  ↓
Sistema operacional mantém notificações
  ↓
[2 segundos depois]
  ↓
Sistema dispara Notificação 1
  ↓
Banner aparece: "✅ Agendamento Confirmado"
  ↓
[15 minutos antes do atendimento]
  ↓
Sistema dispara Notificação 2
  ↓
Banner aparece: "⏰ Atendimento em 15 minutos!"
  ↓
Profissional é avisado
  ↓
Pode abrir app e ver detalhes
```

### 4. Fluxo de Busca

```
Usuário digita na barra de busca
  ↓
searchQuery é atualizado no state
  ↓
Trigger re-render da lista
  ↓
FlatList/ScrollView aplica .filter()
  ↓
Para cada cliente:
  - Converte nome e telefone para lowercase
  - Verifica se contém searchQuery
  - Passa no filtro? → Renderiza
  - Não passa? → Ignora
  ↓
Apenas clientes filtrados aparecem
  ↓
Usuário apaga busca (clica X)
  ↓
searchQuery = ''
  ↓
Filtro retorna true para todos
  ↓
Lista completa aparece novamente
```

### 5. Sincronização entre Telas

```
HomeScreen exibe próximos agendamentos
  ↓
Usuário navega para Agenda
  ↓
AgendaScreen ganha foco
  ↓
componentDidMount() → carregarDados()
  ↓
Busca dados atualizados do banco
  ↓
Usuário cria novo agendamento
  ↓
addAgendamento() → Salva no banco
  ↓
carregarDados() → Agenda atualiza
  ↓
Usuário volta para Home (aba inferior)
  ↓
HomeScreen ganha foco
  ↓
useFocusEffect() é disparado
  ↓
loadAgendamentos() → Busca novamente
  ↓
Lista atualizada com novo agendamento
```

**Por que useFocusEffect?**
- React Native não re-renderiza automaticamente ao trocar de aba
- useFocusEffect detecta quando tela ganha foco
- Garante dados sempre atualizados

---

## Otimizações e Boas Práticas

### 1. Performance

**FlatList vs ScrollView:**
```javascript
// ❌ Ruim para listas grandes
<ScrollView>
  {clientes.map(c => <ClienteCard />)}
</ScrollView>

// ✅ Otimizado com lazy loading
<FlatList
  data={clientes}
  renderItem={({ item }) => <ClienteCard />}
/>
```

**Estrutura de Dados Eficiente:**
```javascript
// ❌ O(n) - Precisa varrer array todo
const agendamento = agendamentos.find(a => 
  a.data === '2025-11-17' && a.hora === '08:30'
);

// ✅ O(1) - Acesso direto
const agendamento = agendamentos['2025-11-17']['08:30'];
```

### 2. Segurança

**SQL Injection Prevention:**
```javascript
// ❌ NUNCA faça isso
const sql = `SELECT * FROM clientes WHERE nome = '${nome}'`;

// ✅ Use prepared statements
const sql = 'SELECT * FROM clientes WHERE nome = ?';
executeSqlAsync(sql, [nome]);
```

**Validação de Entrada:**
```javascript
// ✅ Sempre valide
if (!nome.trim()) {
  Alert.alert('Erro', 'Nome obrigatório');
  return;
}
```

### 3. User Experience

**Feedback Imediato:**
```javascript
// ✅ Confirma ação
Alert.alert('Sucesso', 'Cliente salvo!');

// ✅ Limpa formulário
this.setState({ nome: '', telefone: '' });

// ✅ Atualiza lista
await this.carregarClientes();
```

**Confirmações Destrutivas:**
```javascript
Alert.alert(
  'Excluir cliente',
  'Tem certeza?',
  [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: deletar }
  ]
);
```

### 4. Tratamento de Erros

```javascript
try {
  await addCliente(nome, telefone);
  Alert.alert('Sucesso', 'Cliente adicionado!');
} catch (e) {
  console.warn('Erro:', e);
  Alert.alert('Erro', 'Não foi possível salvar.');
}
```

### 5. Código Limpo

**Funções Helper:**
```javascript
// ✅ Reutilizável
function parseHistorico(historico) {
  try {
    if (typeof historico === 'string') return JSON.parse(historico);
    if (Array.isArray(historico)) return historico;
  } catch (e) {
    console.warn('Erro:', e);
  }
  return [];
}

// Usado em 3 lugares diferentes
const hist1 = parseHistorico(cliente.historico);
const hist2 = parseHistorico(detailClient.historico);
```

**Constantes:**
```javascript
// ✅ Fácil de manter
const COLORS = {
  primary: '#E07A9D',
  secondary: '#F4A7B9',
  text: '#8A2A5E',
  textLight: '#C9A0B0',
  background: '#FFF9FB',
};
```

---

## Resumo Técnico

### Arquitetura
- **Padrão:** MVC simplificado
- **Estado:** Component State (não Redux/Context)
- **Navegação:** React Navigation (Bottom Tabs)
- **Persistência:** SQLite (produção) + AsyncStorage (dev)

### Fluxo de Dados
```
UI (Screens) ←→ Utils (database.js) ←→ Storage (SQLite/AsyncStorage)
                ↓
            Services (PushNotification.js)
```

### Principais Conceitos
1. **Callbacks → Promises:** Modernização de APIs antigas
2. **Fallback Pattern:** SQLite com fallback para AsyncStorage
3. **Helper Functions:** Redução de duplicação de código
4. **Optimistic Updates:** UI atualiza após operação bem-sucedida
5. **Local-First:** Dados locais, sem backend

### Performance
- FlatList para listas grandes
- Mapa de agendamentos para acesso O(1)
- useFocusEffect para sincronização entre telas
- Lazy loading de clientes no modal

### Segurança
- Prepared statements SQL
- Validação de entrada
- Confirmações para ações destrutivas
- Try/catch para operações assíncronas

---

## Próximos Passos (Ideias de Melhorias)

1. **Backend Sync:**
   - Adicionar API REST
   - Sincronizar com servidor
   - Backup na nuvem

2. **Relatórios:**
   - Faturamento mensal
   - Clientes mais frequentes
   - Horários mais populares

3. **Fotos:**
   - Antes/depois de procedimentos
   - Armazenar em historico do cliente

4. **Lembretes por WhatsApp:**
   - Integração com WhatsApp Business API
   - Envio automático 1 dia antes

5. **Bloqueio de Horários:**
   - Marcar intervalo de almoço
   - Dias de folga
   - Feriados

6. **Multi-profissional:**
   - Suporte para vários profissionais
   - Agendas separadas
   - Compartilhamento de clientes

---

**Documento gerado em:** 16/11/2025
**Versão do App:** 1.0.0
**Autor:** GitHub Copilot
