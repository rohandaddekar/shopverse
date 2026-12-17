import { colors } from "@shopverse/design-tokens";
import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { paths } from "@/config/paths";

// "/" → the Home tab. Temporary content; the product list comes in M5.
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Home</Text>
      {/* Pushes the product screen on top of the tabs (Stack). */}
      <Link href={paths.productDetail.getHref("demo-123")} style={styles.link}>
        Open a product
      </Link>
    </View>
  );
}

// Plain StyleSheet until NativeWind (M3b).
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: colors.light.foreground,
  },
  link: {
    fontSize: 16,
    color: colors.light.primary,
    textDecorationLine: "underline",
  },
});
