import { colors } from "@shopverse/design-tokens";
import { useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

// "/products/abc" → [id] in the file name is a dynamic segment
// (web: "/products/:id"). Placeholder; the real detail screen comes in M6.
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Product</Text>
      <Text style={styles.id}>id: {id}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: colors.light.foreground,
  },
  id: {
    fontSize: 16,
    color: colors.light["muted-foreground"],
  },
});
