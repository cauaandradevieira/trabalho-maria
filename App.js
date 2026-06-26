import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Alert,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeAuth,
  getReactNativePersistence,
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================
// FIREBASE CONFIG
// ============================================================
const firebaseConfig = {
  apiKey: 'AIzaSyB6cjCl5e1vInlCvz6Jac8hQVmRWE2Eqrc',
  authDomain: 'trabalho-maria-tads-ifes.firebaseapp.com',
  projectId: 'trabalho-maria-tads-ifes',
  storageBucket: 'trabalho-maria-tads-ifes.firebasestorage.app',
  messagingSenderId: '635598797751',
  appId: '1:635598797751:web:28d2e73637ac40a7674632',
};

// Evita erro "Firebase já inicializado" quando o Snack recarrega o código (hot reload)
const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth;
try {
  auth = initializeAuth(firebaseApp, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  auth = getAuth(firebaseApp);
}

const db = getFirestore(firebaseApp);

// ============================================================
// HELPERS
// ============================================================
function formatPrice(value) {
  const n = Number(value) || 0;
  return `R$ ${n.toFixed(2).replace('.', ',')}`;
}

function formatDate(timestamp) {
  if (!timestamp) return '...';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const d = date.toLocaleDateString('pt-BR');
  const h = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${d} ${h}`;
}

// ============================================================
// HEADER (comum a todas as telas)
// ============================================================
function Header({ onLogoPress, onProfilePress, onBackPress, showBack }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        {showBack ? (
          <TouchableOpacity onPress={onBackPress}>
            <Text style={styles.headerIcon}>{'< Voltar'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <TouchableOpacity onPress={onLogoPress} style={styles.headerCenter}>
        <Text style={styles.logo}>🍔 FoodMarket</Text>
      </TouchableOpacity>

      <View style={styles.headerSide}>
        <TouchableOpacity onPress={onProfilePress}>
          <Text style={[styles.headerIcon, { textAlign: 'right' }]}>👤 Perfil</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ============================================================
// CARD DE ANÚNCIO (reaproveitado na Home e em "Meus anúncios")
// ============================================================
function AdItem({ ad, currentUser, favorites, onToggleFavorite, onEdit, onDelete }) {
  const isOwner = currentUser && ad.userId === currentUser.uid;
  const isFavorite = favorites?.includes(ad.id);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle}>{ad.title}</Text>
        {currentUser ? (
          <TouchableOpacity onPress={() => onToggleFavorite(ad.id)}>
            <Text style={{ fontSize: 20 }}>{isFavorite ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <Text style={styles.cardPrice}>{formatPrice(ad.price)}</Text>
      <Text style={styles.cardMeta}>Vendedor: {ad.userName || ad.userEmail}</Text>
      <Text style={styles.cardMeta}>{formatDate(ad.createdAt)}</Text>
      <Text style={styles.cardDescription} numberOfLines={3}>
        {ad.description}
      </Text>

      <TouchableOpacity
        style={styles.buyButton}
        onPress={() => Alert.alert('Aviso', 'Tente novamente mais tarde')}
      >
        <Text style={styles.buyButtonText}>Comprar</Text>
      </TouchableOpacity>

      {isOwner ? (
        <View style={styles.ownerRow}>
          <TouchableOpacity style={styles.smallButton} onPress={() => onEdit(ad)}>
            <Text style={styles.smallButtonText}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallButton, styles.deleteButton]}
            onPress={() => onDelete(ad)}
          >
            <Text style={styles.smallButtonText}>Excluir</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

// ============================================================
// TELA INICIAL (lista de anúncios + filtro - desafio)
// ============================================================
function HomeScreen({ ads, users, currentUser, favorites, onToggleFavorite, onEdit, onDelete }) {
  const [filterUserId, setFilterUserId] = useState('all');

  const filteredAds =
    filterUserId === 'all' ? ads : ads.filter((a) => a.userId === filterUserId);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal style={styles.filterBar} showsHorizontalScrollIndicator={false}>
        <TouchableOpacity
          style={[styles.chip, filterUserId === 'all' && styles.chipActive]}
          onPress={() => setFilterUserId('all')}
        >
          <Text style={filterUserId === 'all' ? styles.chipTextActive : styles.chipText}>
            Todos
          </Text>
        </TouchableOpacity>

        {users.map((u) => (
          <TouchableOpacity
            key={u.id}
            style={[styles.chip, filterUserId === u.id && styles.chipActive]}
            onPress={() => setFilterUserId(u.id)}
          >
            <Text style={filterUserId === u.id ? styles.chipTextActive : styles.chipText}>
              {u.name || u.email}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filteredAds.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Nenhum anúncio encontrado</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAds}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 12 }}
          renderItem={({ item }) => (
            <AdItem
              ad={item}
              currentUser={currentUser}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          )}
        />
      )}
    </View>
  );
}

// ============================================================
// TELA "MEUS ANÚNCIOS"
// ============================================================
function MyAdsScreen({ ads, currentUser, favorites, onToggleFavorite, onEdit, onDelete }) {
  const myAds = ads.filter((a) => a.userId === currentUser.uid);

  return (
    <View style={{ flex: 1 }}>
      {myAds.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Você ainda não tem anúncios</Text>
        </View>
      ) : (
        <FlatList
          data={myAds}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 12 }}
          renderItem={({ item }) => (
            <AdItem
              ad={item}
              currentUser={currentUser}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          )}
        />
      )}
    </View>
  );
}

// ============================================================
// TELA DE CADASTRO/EDIÇÃO DE ANÚNCIO
// ============================================================
function NewAdScreen({ currentUser, editingAd, onDone }) {
  const [title, setTitle] = useState(editingAd?.title || '');
  const [description, setDescription] = useState(editingAd?.description || '');
  const [price, setPrice] = useState(editingAd ? String(editingAd.price) : '');
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    if (!title.trim() || !description.trim() || !price.trim()) {
      Alert.alert('Erro', 'Preencha todos os campos');
      return;
    }
    const priceNumber = Number(price.replace(',', '.'));
    if (isNaN(priceNumber)) {
      Alert.alert('Erro', 'Preço inválido');
      return;
    }

    setLoading(true);
    try {
      if (editingAd) {
        await updateDoc(doc(db, 'ads', editingAd.id), {
          title: title.trim(),
          description: description.trim(),
          price: priceNumber,
        });
      } else {
        await addDoc(collection(db, 'ads'), {
          title: title.trim(),
          description: description.trim(),
          price: priceNumber,
          userId: currentUser.uid,
          userName: currentUser.displayName || '',
          userEmail: currentUser.email,
          createdAt: serverTimestamp(),
        });
      }
      onDone();
    } catch (e) {
      Alert.alert('Erro', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.formContainer}>
      <Text style={styles.formTitle}>{editingAd ? 'Editar anúncio' : 'Anunciar novo item'}</Text>

      <Text style={styles.label}>Título</Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Ex: Marmita de frango"
      />

      <Text style={styles.label}>Descrição</Text>
      <TextInput
        style={[styles.input, { height: 100 }]}
        value={description}
        onChangeText={setDescription}
        placeholder="Descreva o item"
        multiline
      />

      <Text style={styles.label}>Preço (R$)</Text>
      <TextInput
        style={styles.input}
        value={price}
        onChangeText={setPrice}
        placeholder="Ex: 25.90"
        keyboardType="numeric"
      />

      <TouchableOpacity style={styles.primaryButton} onPress={handleSave} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Salvar</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

// ============================================================
// FORMULÁRIO DE LOGIN
// ============================================================
function LoginForm({ onSwitchToSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert('Erro', 'Preencha email e senha');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) {
      Alert.alert('Erro ao entrar', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.formContainer}>
      <Text style={styles.formTitle}>Login</Text>

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="seuemail@exemplo.com"
      />

      <Text style={styles.label}>Senha</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="••••••••"
      />

      <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Entrar</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={onSwitchToSignup} style={{ marginTop: 16 }}>
        <Text style={styles.linkText}>Não tem conta? Cadastre-se</Text>
      </TouchableOpacity>
    </View>
  );
}

// ============================================================
// FORMULÁRIO DE CADASTRO
// ============================================================
function SignupForm({ onSwitchToLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignup() {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Erro', 'Preencha todos os campos');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Erro', 'A senha deve ter pelo menos 6 caracteres');
      return;
    }
    setLoading(true);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(credential.user, { displayName: name.trim() });
      await setDoc(doc(db, 'users', credential.user.uid), {
        name: name.trim(),
        email: email.trim(),
        favorites: [],
      });
    } catch (e) {
      Alert.alert('Erro ao cadastrar', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.formContainer}>
      <Text style={styles.formTitle}>Cadastro</Text>

      <Text style={styles.label}>Nome</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Seu nome" />

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="seuemail@exemplo.com"
      />

      <Text style={styles.label}>Senha</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="mínimo 6 caracteres"
      />

      <TouchableOpacity style={styles.primaryButton} onPress={handleSignup} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Cadastrar</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={onSwitchToLogin} style={{ marginTop: 16 }}>
        <Text style={styles.linkText}>Já tem conta? Entrar</Text>
      </TouchableOpacity>
    </View>
  );
}

// ============================================================
// TELA DE PERFIL
// ============================================================
function ProfileScreen({ currentUser, onGoToNewAd, onGoToMyAds }) {
  const [authMode, setAuthMode] = useState('login');

  if (!currentUser) {
    return authMode === 'login' ? (
      <LoginForm onSwitchToSignup={() => setAuthMode('signup')} />
    ) : (
      <SignupForm onSwitchToLogin={() => setAuthMode('login')} />
    );
  }

  return (
    <View style={styles.formContainer}>
      <Text style={styles.formTitle}>Meu Perfil</Text>
      <Text style={styles.profileEmail}>{currentUser.email}</Text>

      <TouchableOpacity style={styles.primaryButton} onPress={onGoToNewAd}>
        <Text style={styles.primaryButtonText}>Anunciar novo item</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.primaryButton, { marginTop: 12 }]} onPress={onGoToMyAds}>
        <Text style={styles.primaryButtonText}>Ver meus anúncios</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.primaryButton, styles.logoutButton, { marginTop: 12 }]}
        onPress={() => signOut(auth)}
      >
        <Text style={styles.primaryButtonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

// ============================================================
// APP PRINCIPAL
// ============================================================
export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [screen, setScreen] = useState('home'); // home | profile | newad | myads
  const [ads, setAds] = useState([]);
  const [users, setUsers] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [editingAd, setEditingAd] = useState(null);

  // Observa o estado de login
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Observa a coleção de anúncios (tempo real, ordenado por data desc)
  useEffect(() => {
    const q = query(collection(db, 'ads'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setAds(list);
    });
    return unsub;
  }, []);

  // Observa a coleção de usuários cadastrados (usado no filtro da Home)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUsers(list);
    });
    return unsub;
  }, []);

  // Observa os favoritos do usuário logado
  useEffect(() => {
    if (!currentUser) {
      setFavorites([]);
      return;
    }
    const unsub = onSnapshot(doc(db, 'users', currentUser.uid), (snap) => {
      setFavorites(snap.exists() ? snap.data().favorites || [] : []);
    });
    return unsub;
  }, [currentUser]);

  async function handleToggleFavorite(adId) {
    if (!currentUser) return;
    const userRef = doc(db, 'users', currentUser.uid);
    try {
      if (favorites.includes(adId)) {
        await updateDoc(userRef, { favorites: arrayRemove(adId) });
      } else {
        await updateDoc(userRef, { favorites: arrayUnion(adId) });
      }
    } catch (e) {
      Alert.alert('Erro', e.message);
    }
  }

  function handleEdit(ad) {
    setEditingAd(ad);
    setScreen('newad');
  }

  async function handleDelete(ad) {
    Alert.alert('Confirmar', 'Deseja excluir este anúncio?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'ads', ad.id));
          } catch (e) {
            Alert.alert('Erro', e.message);
          }
        },
      },
    ]);
  }

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#fff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header
        onLogoPress={() => {
          setEditingAd(null);
          setScreen('home');
        }}
        onProfilePress={() => {
          setEditingAd(null);
          setScreen('profile');
        }}
        onBackPress={() => {
          setEditingAd(null);
          setScreen('profile');
        }}
        showBack={screen === 'newad' || screen === 'myads'}
      />

      {screen === 'home' && (
        <HomeScreen
          ads={ads}
          users={users}
          currentUser={currentUser}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}

      {screen === 'profile' && (
        <ProfileScreen
          currentUser={currentUser}
          onGoToNewAd={() => {
            setEditingAd(null);
            setScreen('newad');
          }}
          onGoToMyAds={() => setScreen('myads')}
        />
      )}

      {screen === 'newad' && currentUser && (
        <NewAdScreen
          currentUser={currentUser}
          editingAd={editingAd}
          onDone={() => {
            setEditingAd(null);
            setScreen('myads');
          }}
        />
      )}

      {screen === 'myads' && currentUser && (
        <MyAdsScreen
          ads={ads}
          currentUser={currentUser}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}
    </KeyboardAvoidingView>
  );
}

// ============================================================
// ESTILOS
// ============================================================
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 12,
    paddingHorizontal: 12,
    backgroundColor: '#ff7a00',
  },
  headerSide: { width: 90 },
  headerCenter: { flex: 1, alignItems: 'center' },
  logo: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  headerIcon: { color: '#fff', fontSize: 13 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 16, color: '#888' },
  filterBar: { paddingVertical: 8, paddingHorizontal: 8, maxHeight: 50 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#eee',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#ff7a00' },
  chipText: { color: '#333' },
  chipTextActive: { color: '#fff', fontWeight: 'bold' },
  card: {
    backgroundColor: '#f7f7f7',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 17, fontWeight: 'bold', flex: 1 },
  cardPrice: { fontSize: 16, color: '#ff7a00', fontWeight: 'bold', marginTop: 2 },
  cardMeta: { fontSize: 12, color: '#777', marginTop: 2 },
  cardDescription: { fontSize: 14, color: '#444', marginTop: 6 },
  buyButton: {
    backgroundColor: '#ff7a00',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  buyButtonText: { color: '#fff', fontWeight: 'bold' },
  ownerRow: { flexDirection: 'row', marginTop: 10 },
  smallButton: {
    backgroundColor: '#555',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 8,
  },
  deleteButton: { backgroundColor: '#c0392b' },
  smallButtonText: { color: '#fff', fontSize: 12 },
  formContainer: { padding: 20, flexGrow: 1 },
  formTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  label: { fontSize: 13, color: '#555', marginBottom: 4, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: '#ff7a00',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  logoutButton: { backgroundColor: '#c0392b' },
  linkText: { color: '#ff7a00', textAlign: 'center', fontWeight: 'bold' },
  profileEmail: { fontSize: 15, color: '#333', marginBottom: 10 },
});