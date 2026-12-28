import { useFonts } from 'expo-font';
import fontRegular from '@expo-google-fonts/nunito-sans/400Regular/NunitoSans_400Regular.ttf';
import fontSemiBold from '@expo-google-fonts/nunito-sans/600SemiBold/NunitoSans_600SemiBold.ttf';
import fontBold from '@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf';
import { BootstrapScreen } from '@drako/frontend';
import { DrakoProvider } from '@drako/ui';
import { ActivityIndicator, StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

export default function App() {
  const [loaded, error] = useFonts({
    NunitoSans: fontRegular,
    NunitoSansSemiBold: fontSemiBold,
    NunitoSansBold: fontBold,
  });
  if (error !== null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Text>No pudimos abrir Drako. Vuelve a intentarlo.</Text>
      </View>
    );
  }
  if (!loaded)
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator accessibilityLabel="Abriendo Drako" />
      </View>
    );
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F6F0' }}>
        <StatusBar barStyle="dark-content" />
        <DrakoProvider>
          <BootstrapScreen />
        </DrakoProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
