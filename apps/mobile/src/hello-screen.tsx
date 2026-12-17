import { colors } from "@shopverse/design-tokens";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";

// Temporary screen for M2 (replaced by Expo Router routes in M3).
export function HelloScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hello ShopVerse</Text>
      <StatusBar style="auto" />
    </View>
  );
}

// Plain StyleSheet for now; NativeWind classes come in M3.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.light.background,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: colors.light.primary,
  },
});
