import React from 'react';
import { View, Text, StyleSheet, ImageBackground, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { colors } from '../theme/colors';
import { RootStackScreenProps } from '../types/navigation';
import { Ionicons } from '@expo/vector-icons';
import { getTrainingImageSource } from '../components/TrainingCard';

type Props = RootStackScreenProps<'ClientTrainingDetails'>;

function getActivityMeta(name: string) {
  const n = name.toLowerCase();
  if (n.includes('cardio')) return { duration: '45–60 min', intensity: 'Élevée', equipment: 'Tapis & Vélos' };
  if (n.includes('yoga')) return { duration: '60 min', intensity: 'Modérée', equipment: 'Tapis & Blocs' };
  if (n.includes('cross')) return { duration: '50 min', intensity: 'Haute (HIIT)', equipment: 'Kettlebell & Rigs' };
  if (n.includes('zumba')) return { duration: '55 min', intensity: 'Cardio Rythmé', equipment: 'Salle Studio' };
  return { duration: 'Accès Libre', intensity: 'Tous Niveaux', equipment: 'Machines & Poids' };
}

export default function ClientTrainingDetailsScreen({ route, navigation }: Props) {
  const { training } = route.params;
  const meta = getActivityMeta(training.name);

  return (
    <View style={styles.container}>
      <ImageBackground
        source={getTrainingImageSource(training.imageUrl, training.name, training.id)}
        style={styles.headerImage}
      >
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </ImageBackground>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>{training.name}</Text>
          <View style={styles.statusBadge}>
            <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
            <Text style={styles.statusText}>Activité Disponible</Text>
          </View>
        </View>

        <View style={styles.featuresGrid}>
          <View style={styles.featureCard}>
            <Ionicons name="time-outline" size={22} color={colors.primary} />
            <Text style={styles.featureValue}>{meta.duration}</Text>
            <Text style={styles.featureLabel}>Durée</Text>
          </View>
          <View style={styles.featureCard}>
            <Ionicons name="flame-outline" size={22} color={colors.secondary} />
            <Text style={styles.featureValue}>{meta.intensity}</Text>
            <Text style={styles.featureLabel}>Intensité</Text>
          </View>
          <View style={styles.featureCard}>
            <Ionicons name="fitness-outline" size={22} color={colors.accent} />
            <Text style={styles.featureValue}>{meta.equipment}</Text>
            <Text style={styles.featureLabel}>Matériel</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>À propos du programme</Text>
        <Text style={styles.description}>
          {training.description || 'Programme encadré accessible avec votre abonnement actif.'}
        </Text>

        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={styles.enterButton}
            onPress={() => navigation.navigate('ClientRoot', { screen: 'QRCode' })}
          >
            <Ionicons name="qr-code-outline" size={20} color="#090A0F" style={{ marginRight: 8 }} />
            <Text style={styles.enterText}>POINTER MA PRÉSENCE</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.secondaryText}>RETOUR AUX ACTIVITÉS</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerImage: { width: '100%', height: 290, justifyContent: 'flex-start' },
  overlay: { flex: 1, backgroundColor: 'rgba(9, 10, 15, 0.45)', padding: 20, paddingTop: Platform.OS === 'ios' ? 48 : 24 },
  backButton: {
    width: 44,
    height: 44,
    backgroundColor: 'rgba(9, 10, 15, 0.75)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  content: { flex: 1, padding: 24, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background, marginTop: -28 },
  headerRow: { marginBottom: 20 },
  title: { fontSize: 30, fontWeight: '900', color: colors.text, marginBottom: 10, letterSpacing: 0.3 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(212, 255, 0, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, alignSelf: 'flex-start', borderWidth: 1, borderColor: 'rgba(212, 255, 0, 0.2)' },
  statusText: { color: colors.primary, marginLeft: 6, fontWeight: '800', fontSize: 12 },
  featuresGrid: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  featureCard: { flex: 1, backgroundColor: colors.surface, padding: 12, borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  featureValue: { color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 6, textAlign: 'center' },
  featureLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: colors.primary, marginBottom: 12, letterSpacing: 0.5 },
  description: { fontSize: 15, color: colors.textSecondary, lineHeight: 24, marginBottom: 28 },
  actionContainer: { marginBottom: 32, gap: 12 },
  enterButton: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  enterText: { color: '#090A0F', fontWeight: '900', fontSize: 15, letterSpacing: 0.8 },
  secondaryButton: {
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryText: { color: colors.textSecondary, fontWeight: '800', fontSize: 13, letterSpacing: 0.8 },
});
