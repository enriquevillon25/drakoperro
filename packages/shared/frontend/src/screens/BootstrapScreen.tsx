import { Screen, Text, View } from '@drako/ui';

/** Pantalla de arranque real, sin perros ni funcionalidades simuladas. */
export function BootstrapScreen() {
  return (
    <Screen>
      <View gap="md" width="100%" maxWidth={560}>
        <Text color="primary" fontSize={18} fontWeight="700">
          DRAKO
        </Text>
        <Text color="color" fontSize={32} fontWeight="700" lineHeight="40px">
          El cuidado de tu perro,{`\n`}en un solo lugar.
        </Text>
        <Text color="textMuted" fontSize={16} lineHeight="25px">
          Su historia, sus cuidados y cada momento importante.
        </Text>
        <View
          backgroundColor="surface"
          borderColor="borderColor"
          borderWidth={1}
          borderRadius="card"
          padding="lg"
          gap="sm"
          marginTop="md"
        >
          <Text fontSize={20} fontWeight="700" color="color">
            Tu espacio está en preparación
          </Text>
          <Text color="textMuted" fontSize={16} lineHeight="25px">
            Pronto podrás empezar a construir la historia de tu compañero.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
