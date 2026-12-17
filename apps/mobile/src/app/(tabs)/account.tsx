import { colors } from "@shopverse/design-tokens";
import { StyleSheet, Text, View } from "react-native";

// "/account" → the Account tab. Login/register come here in M8.
export default function AccountScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Account</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: colors.light.foreground,
  },
});
