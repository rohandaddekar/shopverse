import { TextInput } from "react-native";

import { cn } from "@/lib/utils";

type InputProps = React.ComponentProps<typeof TextInput> & {
  // Red border. (Web uses aria-invalid + CSS; native has no aria-invalid.)
  invalid?: boolean;
};

// react-native-reusables Input, native classes only (we own this code).
// <TextInput> is the native <input>: onChangeText gives the string directly.
function Input({ className, invalid, ...props }: InputProps) {
  return (
    <TextInput
      className={cn(
        "border-input bg-background text-foreground dark:bg-input/30 h-11 w-full rounded-md border px-3 py-1 text-base leading-5",
        invalid && "border-destructive",
        props.editable === false && "opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
export type { InputProps };
