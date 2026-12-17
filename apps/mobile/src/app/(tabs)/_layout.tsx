import { colors } from "@shopverse/design-tokens";
import { Tabs } from "expo-router";
import { House, User } from "lucide-react-native";

// (tabs) is a route GROUP: the folder name is in parentheses, so it groups
// files under one navigator without adding "/tabs" to the URL.
// Every file in this folder becomes one tab of the bottom tab bar.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.light.primary,
        tabBarInactiveTintColor: colors.light["muted-foreground"],
        sceneStyle: { backgroundColor: colors.light.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <House color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
