import { colors } from "@shopverse/design-tokens";
import { Tabs } from "expo-router";
import { House, User } from "lucide-react-native";

import { useColorScheme } from "@/hooks/use-color-scheme";

// (tabs) is a route GROUP: the folder name is in parentheses, so it groups
// files under one navigator without adding "/tabs" to the URL.
// Every file in this folder becomes one tab of the bottom tab bar.
// Colors come from the navigation theme (root _layout.tsx); only the
// inactive tint is set here, because the theme has no "muted" color.
export default function TabsLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarInactiveTintColor: colors[colorScheme]["muted-foreground"],
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          // Home draws its own top area (search bar later), so no header.
          headerShown: false,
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
