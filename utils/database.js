// database.js - reescrito para usar expo-sqlite corretamente
let SQLite;
try {
  // use require to avoid issues with different bundlers/environments
  // and to make the import more resilient at runtime
  SQLite = require('expo-sqlite');
} catch (e) {
  SQLite = null;
}
let AsyncStorage = null;
try {
  AsyncStorage = require('@react-native-async-storage/async-storage');
  // Compat: some bundlers expose the module on .default
  if (AsyncStorage && AsyncStorage.default) AsyncStorage = AsyncStorage.default;
} catch (e) {
  AsyncStorage = null;
}

const DB_NAME = 'ArielaLashDB.db';
let db = null;
let usingFallback = false;

// Helper functions for AsyncStorage operations
async function getStorageItem(key, defaultValue = []) {
  if (!AsyncStorage) return defaultValue;
  try {
    const item = await AsyncStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    console.warn(`Erro ao ler ${key}:`, e);
    return defaultValue;
  }
}

async function setStorageItem(key, value) {
  if (!AsyncStorage) return false;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`Erro ao salvar ${key}:`, e);
    return false;
  }
}

if (SQLite && typeof SQLite.openDatabase === 'function') {
  try {
    db = SQLite.openDatabase(DB_NAME);
  } catch (e) {
    console.warn('Erro ao abrir expo-sqlite:', e);
    db = null;
  }
}

// Fallback: se expo-sqlite não estiver disponível no runtime (evita crash na app)
if (!db) {
  usingFallback = true;
  console.warn('expo-sqlite não disponível no runtime — usando fallback em memória (sem persistência).');
  // Simple in-memory fallback that implements the minimal transaction/executeSql shape
  db = {
    transaction(cb) {
      try {
        const tx = {
          executeSql(_sql, _params, success) {
            console.warn('[DB fallback] executeSql chamado com:', _sql, _params);
            // resolve with empty result compatible with expo-sqlite shape
            const result = { rows: { length: 0, item: () => null }, rowsAffected: 0, insertId: undefined };
            if (typeof success === 'function') success(tx, result);
          },
        };
        cb(tx);
      } catch (e) {
        console.warn('[DB fallback] transaction error:', e);
      }
    },
  };
}

function executeSqlAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    try {
      db.transaction((tx) => {
        tx.executeSql(
          sql,
          params,
          (_tx, result) => resolve(result),
          (_tx, err) => reject(err)
        );
      }, (err) => reject(err));
    } catch (e) {
      reject(e);
    }
  });
}

export async function initDatabase() {
  try {
    if (usingFallback) {
      // garantir chaves no AsyncStorage
      if (AsyncStorage) {
        const clients = await AsyncStorage.getItem('@arl_clients');
        if (!clients) await AsyncStorage.setItem('@arl_clients', JSON.stringify([]));
        const ag = await AsyncStorage.getItem('@arl_agendamentos');
        if (!ag) await AsyncStorage.setItem('@arl_agendamentos', JSON.stringify([]));
      }
      console.log('Banco (fallback) inicializado com sucesso ✅');
      return;
    }

    // Criar tabelas se não existirem
    await executeSqlAsync(`CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      telefone TEXT NOT NULL,
      historico TEXT
    );`);

    await executeSqlAsync(`CREATE TABLE IF NOT EXISTS agendamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      data_hora TEXT NOT NULL,
      procedimento TEXT NOT NULL,
      duracao INTEGER DEFAULT 0,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    );`);

    console.log('Banco inicializado com sucesso ✅');
  } catch (e) {
    console.warn('Erro inicializando DB:', e);
    throw e;
  }
}

// CLIENTES
export async function addCliente(nome, telefone, historicoText = '') {
  if (usingFallback) {
    try {
      console.log('[DB] addCliente fallback:', { nome, telefone, historicoText });
      const list = await getStorageItem('@arl_clients');
      const id = Date.now();
      list.push({ id, nome, telefone, historico: historicoText });
      await setStorageItem('@arl_clients', list);
      console.log('[DB] addCliente persisted, new id:', id);
      return id;
    } catch (e) {
      console.warn('Erro addCliente fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync(
    'INSERT INTO clientes (nome, telefone, historico) VALUES (?, ?, ?);',
    [nome, telefone, historicoText]
  );
  return res.insertId;
}

export async function getClientes() {
  if (usingFallback) {
    console.log('[DB] getClientes fallback - reading @arl_clients');
    return await getStorageItem('@arl_clients');
  }

  const res = await executeSqlAsync('SELECT * FROM clientes ORDER BY nome ASC;');
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getClienteByName(nome) {
  if (usingFallback) {
    try {
      const clients = await getClientes();
      return clients.find((c) => c.nome === nome) || null;
    } catch (e) {
      console.warn('Erro getClienteByName fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync('SELECT * FROM clientes WHERE nome = ? LIMIT 1;', [nome]);
  if (res.rows.length > 0) return res.rows.item(0);
  return null;
}

export async function updateCliente(id, nome, telefone, historicoText = '') {
  if (usingFallback) {
    try {
      const list = await getStorageItem('@arl_clients');
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) return false;
      list[idx] = { ...list[idx], nome, telefone, historico: historicoText };
      return await setStorageItem('@arl_clients', list);
    } catch (e) {
      console.warn('Erro updateCliente fallback:', e);
      return false;
    }
  }

  const res = await executeSqlAsync('UPDATE clientes SET nome = ?, telefone = ?, historico = ? WHERE id = ?;', [nome, telefone, historicoText, id]);
  return res.rowsAffected > 0;
}

// AGENDAMENTOS
export async function addAgendamento(cliente_id, data_hora, procedimento, duracao = 0) {
  if (usingFallback) {
    try {
      const list = await getStorageItem('@arl_agendamentos');
      const id = Date.now();
      list.push({ id, cliente_id, data_hora, procedimento, duracao });
      await setStorageItem('@arl_agendamentos', list);
      return id;
    } catch (e) {
      console.warn('Erro addAgendamento fallback:', e);
      return null;
    }
  }

  const res = await executeSqlAsync(
    'INSERT INTO agendamentos (cliente_id, data_hora, procedimento, duracao) VALUES (?, ?, ?, ?);',
    [cliente_id, data_hora, procedimento, duracao]
  );
  return res.insertId;
}

export async function getAllAgendamentos() {
  if (usingFallback) {
    try {
      const agList = await getStorageItem('@arl_agendamentos');
      const clients = await getClientes();
      return agList
        .map((a) => {
          const c = clients.find((x) => x.id === a.cliente_id) || {};
          return { ...a, nome: c.nome || null, telefone: c.telefone || null };
        })
        .sort((x, y) => (x.data_hora > y.data_hora ? 1 : -1));
    } catch (e) {
      console.warn('Erro getAllAgendamentos fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     ORDER BY a.data_hora ASC;`
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getAgendamentosByDate(date) {
  const startOfDay = `${date} 00:00:00`;
  const endOfDay = `${date} 23:59:59`;
  if (usingFallback) {
    try {
      const all = await getAllAgendamentos();
      return all.filter((a) => a.data_hora >= startOfDay && a.data_hora <= endOfDay);
    } catch (e) {
      console.warn('Erro getAgendamentosByDate fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     WHERE a.data_hora BETWEEN ? AND ?
     ORDER BY a.data_hora ASC;`,
    [startOfDay, endOfDay]
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function getAgendamentosByClient(cliente_id) {
  if (usingFallback) {
    try {
      const agList = await getStorageItem('@arl_agendamentos');
      const clients = await getClientes();
      return agList
        .filter((a) => a.cliente_id === cliente_id)
        .map((a) => {
          const c = clients.find((x) => x.id === a.cliente_id) || {};
          return { ...a, nome: c.nome || null, telefone: c.telefone || null };
        })
        .sort((x, y) => (x.data_hora < y.data_hora ? 1 : -1));
    } catch (e) {
      console.warn('Erro getAgendamentosByClient fallback:', e);
      return [];
    }
  }

  const res = await executeSqlAsync(
    `SELECT a.id, a.cliente_id, a.data_hora, a.procedimento, a.duracao, c.nome, c.telefone
     FROM agendamentos a
     LEFT JOIN clientes c ON a.cliente_id = c.id
     WHERE a.cliente_id = ?
     ORDER BY a.data_hora DESC;`,
    [cliente_id]
  );
  const rows = [];
  for (let i = 0; i < res.rows.length; i++) rows.push(res.rows.item(i));
  return rows;
}

export async function deleteAgendamento(id) {
  if (usingFallback) {
    try {
      const list = await getStorageItem('@arl_agendamentos');
      const idx = list.findIndex((a) => a.id === id);
      if (idx === -1) return false;
      list.splice(idx, 1);
      return await setStorageItem('@arl_agendamentos', list);
    } catch (e) {
      console.warn('Erro deleteAgendamento fallback:', e);
      return false;
    }
  }

  const res = await executeSqlAsync('DELETE FROM agendamentos WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}

export async function deleteCliente(id) {
  if (usingFallback) {
    try {
      const list = await getStorageItem('@arl_clients');
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) return false;
      list.splice(idx, 1);
      await setStorageItem('@arl_clients', list);

      // remove related agendamentos
      const agList = await getStorageItem('@arl_agendamentos');
      const filtered = agList.filter((a) => a.cliente_id !== id);
      await setStorageItem('@arl_agendamentos', filtered);

      return true;
    } catch (e) {
      console.warn('Erro deleteCliente fallback:', e);
      return false;
    }
  }

  await executeSqlAsync('DELETE FROM agendamentos WHERE cliente_id = ?;', [id]);
  const res = await executeSqlAsync('DELETE FROM clientes WHERE id = ?;', [id]);
  return res.rowsAffected > 0;
}

