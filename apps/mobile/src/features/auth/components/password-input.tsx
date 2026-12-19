import { colors } from "@shopverse/design-tokens";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Input, type InputProps } from "@/components/ui/input";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<InputProps, "secureTextEntry">;

// An <Input> with a show/hide (eye) button. secureTextEntry = type="password".
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const colorScheme = useColorScheme();
  const Icon = visible ? EyeOff : Eye;

  return (
    <View className="justify-center">
      <Input
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        // Room on the right so text never runs under the button.
        className={cn("pr-12", className)}
        {...props}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        role="button"
        aria-label={visible ? "Hide password" : "Show password"}
        // 44px: a finger needs a bigger target than a mouse pointer.
        className="absolute right-0 h-11 w-11 items-center justify-center"
      >
        <Icon size={20} color={colors[colorScheme]["muted-foreground"]} />
      </Pressable>
    </View>
  );
}
