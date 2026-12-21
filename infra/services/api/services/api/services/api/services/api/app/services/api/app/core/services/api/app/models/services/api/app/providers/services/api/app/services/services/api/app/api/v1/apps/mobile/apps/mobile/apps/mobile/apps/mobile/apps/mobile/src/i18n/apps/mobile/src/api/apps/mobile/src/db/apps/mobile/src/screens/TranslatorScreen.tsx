import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import { LANGUAGES, type LangCode } from '../i18n/languages';
import { synthesizeSpeech, transcribeAudio, translateText } from '../api/client';
import {
  getRecentHistory,
  lookupOfflineTranslation,
  saveTranslation,
  type HistoryItem,
} from '../db/history';

export default function TranslatorScreen() {
  const [sourceLang, setSourceLang] = useState<LangCode | 'auto'>('auto');
  const [targetLang, setTargetLang] = useState<LangCode>('teo');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    getRecentHistory().then(setHistory).catch(() => {});
  }, []);

  const refreshHistory = async () => {
    const items = await getRecentHistory();
    setHistory(items);
  };

  const handleTranslate = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (sourceLang !== 'auto' && sourceLang === targetLang) {
      Alert.alert('Choose different languages', 'Source and target must differ.');
      return;
    }

    setLoading(true);
    try {
      const res = await translateText({
        text: trimmed,
        target_language: targetLang,
        source_language: sourceLang === 'auto' ? undefined : sourceLang,
      });
      setOutputText(res.translated_text);
      await saveTranslation({
        source_text: trimmed,
        translated_text: res.translated_text,
        source_language: res.source_language,
        target_language: res.target_language,
      });
      await refreshHistory();
    } catch {
      const offline = await lookupOfflineTranslation(
        trimmed,
        targetLang,
        sourceLang === 'auto' ? null : sourceLang
      );
      if (offline) {
        setOutputText(offline);
        Alert.alert('Offline mode', 'Showing cached translation from device history.');
      } else {
        Alert.alert('Translation failed', 'Check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleRecord = async () => {
    if (recording) {
      setLoading(true);
      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecording(null);
        if (uri) {
          const sttLang: LangCode = sourceLang === 'auto' ? 'eng' : sourceLang;
          const stt = await transcribeAudio(uri, sttLang);
          setInputText(stt.text);
        }
      } catch (e: any) {
        Alert.alert('Speech-to-text error', e.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission required', 'Microphone access is needed for voice input.');
      return;
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    const { recording: rec } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );
    setRecording(rec);
  };

  const handleSpeak = async () => {
    if (!outputText) return;
    setLoading(true);
    try {
      const { audio_url } = await synthesizeSpeech(outputText, targetLang);
      const { sound } = await Audio.Sound.createAsync({ uri: audio_url });
      await sound.playAsync();
    } catch (e: any) {
      Alert.alert('Text-to-speech error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Multilingual Translator</Text>

      <Text style={styles.label}>From</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => setSourceLang('auto')}
          style={[styles.chip, sourceLang === 'auto' && styles.chipActive]}
        >
          <Text style={[styles.chipText, sourceLang === 'auto' && styles.chipTextActive]}>
            Auto
          </Text>
        </Pressable>
        {LANGUAGES.map((l) => (
          <Pressable
            key={`src-${l.code}`}
            onPress={() => setSourceLang(l.code)}
            style={[styles.chip, sourceLang === l.code && styles.chipActive]}
          >
            <Text style={[styles.chipText, sourceLang === l.code && styles.chipTextActive]}>
              {l.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>To</Text>
      <View style={styles.row}>
        {LANGUAGES.map((l) => (
          <Pressable
            key={`tgt-${l.code}`}
            onPress={() => setTargetLang(l.code)}
            style={[styles.chip, targetLang === l.code && styles.chipActive]}
          >
            <Text style={[styles.chipText, targetLang === l.code && styles.chipTextActive]}>
              {l.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Type or record text to translate..."
        multiline
        value={inputText}
        onChangeText={setInputText}
      />

      <View style={styles.actions}>
        <Pressable style={styles.btnPrimary} onPress={handleTranslate} disabled={loading}>
          <Text style={styles.btnText}>Translate</Text>
        </Pressable>
        <Pressable
          style={[styles.btnSecondary, recording && styles.btnRecording]}
          onPress={toggleRecord}
        >
          <Text style={styles.btnText}>{recording ? 'Stop Mic' : 'Voice In'}</Text>
        </Pressable>
      </View>

      {loading && <ActivityIndicator style={{ marginVertical: 10 }} />}

      {!!outputText && (
        <View style={styles.outputCard}>
          <Text style={styles.outputText}>{outputText}</Text>
          <Pressable style={styles.btnSpeak} onPress={handleSpeak}>
            <Text style={styles.btnText}>Play Audio</Text>
          </Pressable>
        </View>
      )}

      <Text style={[styles.label, { marginTop: 16 }]}>Recent History</Text>
      <FlatList
        data={history}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <View style={styles.historyItem}>
            <Text style={styles.historyMeta}>
              {item.source_language} → {item.target_language}
            </Text>
            <Text style={styles.historySrc}>{item.source_text}</Text>
            <Text style={styles.historyTgt}>{item.translated_text}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#F8FAFC' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 12, color: '#0F172A' },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: '#0F766E' },
  chipText: { fontSize: 13, color: '#1E293B' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  input: {
    minHeight: 100,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    textAlignVertical: 'top',
    fontSize: 15,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btnPrimary: {
    flex: 1,
    backgroundColor: '#0F766E',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnSecondary: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnRecording: { backgroundColor: '#DC2626' },
  btnSpeak: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#0369A1',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnText: { color: '#FFFFFF', fontWeight: '600' },
  outputCard: {
    marginTop: 14,
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  outputText: { fontSize: 16, color: '#0F172A' },
  historyItem: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyMeta: { fontSize: 11, color: '#64748B', textTransform: 'uppercase' },
  historySrc: { fontSize: 13, color: '#334155', marginTop: 2 },
  historyTgt: { fontSize: 14, color: '#0F172A', fontWeight: '600', marginTop: 2 },
});
