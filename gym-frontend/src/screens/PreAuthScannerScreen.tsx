import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { RootStackScreenProps } from '../types/navigation';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAlert } from '../components/CustomAlert';

type Props = RootStackScreenProps<'PreAuthScanner'>;

function extractManagerId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsedUrl = new URL(trimmed);
    return (parsedUrl.searchParams.get('managerId') || trimmed).trim();
  } catch {
    const match = trimmed.match(/[?&]managerId=([^&]+)/i);
    if (match) return decodeURIComponent(match[1]).trim();
    return trimmed;
  }
}

export default function PreAuthScannerScreen({ navigation }: Props) {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const { showAlert, AlertComponent } = useAlert();

  useEffect(() => {
    const getBarCodeScannerPermissions = async () => {
      try {
        const { status } = await Camera.requestCameraPermissionsAsync();
        setHasPermission(status === 'granted');
      } catch {
        setHasPermission(false);
      }
    };
    getBarCodeScannerPermissions();
  }, []);

  const promptActionForManager = (rawData: string) => {
    const extractedId = extractManagerId(rawData);
    if (!extractedId) {
      showAlert({
        type: 'warning',
        title: 'Code manquant',
        message: 'Veuillez scanner ou saisir un code de salle valide.',
      });
      return;
    }

    showAlert({
      type: 'info',
      title: 'Salle détectée',
      message: 'Que souhaitez-vous faire pour cette salle ?',
      buttons: [
        {
          text: "M'inscrire",
          onPress: () => navigation.navigate('Register', { managerId: extractedId }),
        },
        {
          text: 'Payer mon mois',
          onPress: () => navigation.navigate('Login', { intent: 'RENEW', managerId: extractedId }),
        },
        {
          text: 'Annuler',
          style: 'cancel',
          onPress: () => setScanned(false),
        },
      ],
    });
  };

  const handleBarCodeScanned = ({ data }: { type: string; data: string }) => {
    setScanned(true);
    promptActionForManager(data);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {AlertComponent}

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerLabel}>ACCÈS SALLE</Text>
      </View>

      <Text style={styles.title}>Rejoindre une salle</Text>
      <Text style={styles.subtitle}>
        Scannez le QR Code affiché à l'accueil de votre salle ou saisissez son identifiant ci-dessous.
      </Text>

      <View style={styles.cameraCard}>
        {hasPermission === true ? (
          <View style={styles.cameraContainer}>
            <CameraView
              onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              style={StyleSheet.absoluteFillObject}
            />
          </View>
        ) : (
          <View style={styles.cameraFallback}>
            <Ionicons name="qr-code-outline" size={48} color={colors.primary} />
            <Text style={styles.fallbackTitle}>
              {hasPermission === null
                ? 'Initialisation de la caméra...'
                : Platform.OS === 'web'
                  ? 'Caméra indisponible sur ce navigateur'
                  : 'Accès caméra refusé'}
            </Text>
            <Text style={styles.fallbackText}>
              Utilisez le champ ci-dessous pour coller le lien ou le code fourni par votre salle.
            </Text>
          </View>
        )}

        {scanned && (
          <Button
            title="SCANNER À NOUVEAU"
            variant="secondary"
            onPress={() => setScanned(false)}
            style={{ marginTop: 8 }}
          />
        )}
      </View>

      <View style={styles.manualCard}>
        <Text style={styles.manualLabel}>SAISIE MANUELLE (CODE OU LIEN SALLE)</Text>
        <Input
          placeholder="Collez l'ID ou le lien QR de la salle..."
          value={manualCode}
          onChangeText={setManualCode}
          autoCapitalize="none"
        />
        <Button
          title="CONTINUER AVEC CE CODE"
          onPress={() => promptActionForManager(manualCode)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: colors.background,
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 56 : 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerLabel: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 8,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  cameraCard: {
    alignItems: 'center',
    marginBottom: 24,
  },
  cameraContainer: {
    width: '100%',
    maxWidth: 320,
    height: 280,
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  cameraFallback: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
  },
  fallbackTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'center',
  },
  fallbackText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  manualCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  manualLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
});
