// screens/HomeScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, ScrollView, Dimensions } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { getAllAgendamentos } from '../utils/database';

// Substitua estes valores pelos seus reais (ou passe via config/props)
const INSTAGRAM_HANDLE = ''; // ex: 'ariela.lash'
const WHATSAPP_PHONE = ''; // ex: '5511999999999' (com código do país, sem +)

const HomeScreen = ({ navigation }) => {
  const [proximos, setProximos] = useState([]);
  const windowHeight = Dimensions.get('window').height;
  // add extra bottom padding so footer social buttons are not covered by the tab bar
  const contentStyle = { ...styles.container, minHeight: windowHeight + 140, paddingBottom: 160 };

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const all = await getAllAgendamentos();
        const now = new Date();
        const upcoming = (all || [])
          .map((a) => ({ ...a, dateObj: a.data_hora ? new Date(a.data_hora.replace(' ', 'T')) : null }))
          .filter((a) => a.dateObj && a.dateObj >= now)
          .sort((a, b) => a.dateObj - b.dateObj)
          .slice(0, 3);
        if (mounted) setProximos(upcoming);
      } catch (e) {
        console.warn('Erro ao carregar próximos agendamentos:', e);
      }
    }
    load();
    const timer = setInterval(load, 30000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const abrirInstagram = async () => {
    const url = INSTAGRAM_HANDLE ? `https://instagram.com/${INSTAGRAM_HANDLE}` : 'https://instagram.com';
    try {
      await Linking.openURL(url);
    } catch (e) {
      console.warn('Erro abrindo Instagram:', e);
    }
  };

  const abrirWhatsApp = async () => {
    if (!WHATSAPP_PHONE) {
      const url = 'https://wa.me/';
      try {
        await Linking.openURL(url);
      } catch (e) {
        console.warn('Erro abrindo WhatsApp:', e);
      }
      return;
    }
    const url = `https://wa.me/${WHATSAPP_PHONE}`;
    try {
      await Linking.openURL(url);
    } catch (e) {
      console.warn('Erro abrindo WhatsApp:', e);
    }
  };

  const formatDateTime = (a) => {
    if (!a || !a.dateObj) return '';
    const d = a.dateObj;
    const date = d.toLocaleDateString();
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${date} ${time}`;
  };

  return (
    <ScrollView contentContainerStyle={contentStyle}>
  <MaterialCommunityIcons name="butterfly" size={96} color="#8A2A5E" style={styles.butterfly} />
  <Text style={styles.titulo}>Ariela Lash Designer</Text>
  <Text style={styles.subtitulo}>Beleza com carinho — agende seu horário</Text>

      <TouchableOpacity
        style={styles.botao}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Clientes')}
      >
        <Ionicons name="people" size={20} color="#fff" style={{ marginRight: 10 }} />
        <Text style={styles.botaoTexto}>Clientes</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.botao, { marginTop: 12 }]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Agenda')}
      >
        <Ionicons name="calendar" size={20} color="#fff" style={{ marginRight: 10 }} />
        <Text style={styles.botaoTexto}>Agenda</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Próximos atendimentos</Text>
        {proximos.length === 0 ? (
          <Text style={styles.empty}>Nenhum atendimento próximo.</Text>
        ) : (
          proximos.map((a) => (
            <View key={a.id} style={styles.itemRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{a.nome ? a.nome.charAt(0).toUpperCase() : '–'}</Text>
              </View>
              <View style={styles.itemContent}>
                <Text style={styles.itemTitle}>{a.nome || '—'}</Text>
                <Text style={styles.itemSubtitle}>{a.procedimento || ''}</Text>
              </View>
              <Text style={styles.itemTime}>{formatDateTime(a)}</Text>
            </View>
          ))
        )}
      </View>

      {/* Footer: social buttons placed at the end of the scrollable content */}
      <View style={styles.rowButtons}>
        <TouchableOpacity style={styles.iconButton} onPress={abrirInstagram}>
          <Ionicons name="logo-instagram" size={28} color="#fff" />
          <Text style={styles.iconText}>Instagram</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconButton} onPress={abrirWhatsApp}>
          <Ionicons name="logo-whatsapp" size={28} color="#fff" />
          <Text style={styles.iconText}>WhatsApp</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#FADADD',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 30,
  },
  butterfly: { marginTop: 18, marginBottom: 6, shadowColor: '#8A2A5E', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#E07A9D',
    marginBottom: 8,
  },
  subtitulo: { color: '#8A2A5E', marginBottom: 12, fontSize: 14, fontWeight: '500' },
  rowButtons: { flexDirection: 'row', width: '100%', justifyContent: 'space-around', marginBottom: 24 },
  iconButton: {
    backgroundColor: '#8A2A5E',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    width: 140,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  iconText: { color: '#fff', marginTop: 6, fontWeight: '600' },
  botao: {
    backgroundColor: '#F4A7B9',
    paddingVertical: 18,
    paddingHorizontal: 30,
    borderRadius: 14,
    marginVertical: 14,
    width: '90%',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  botaoTexto: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  card: { width: '100%', backgroundColor: '#fff', borderRadius: 10, padding: 12, marginTop: 18, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  cardTitle: { fontWeight: '700', color: '#8A2A5E', marginBottom: 8 },
  empty: { color: '#666' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#f6eef6' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#E07A9D', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontWeight: '700' },
  itemContent: { flex: 1 },
  itemTitle: { fontWeight: '700', color: '#333' },
  itemSubtitle: { color: '#666', marginTop: 2 },
  itemTime: { color: '#E07A9D', marginLeft: 12, fontWeight: '600' },
});

export default HomeScreen;
