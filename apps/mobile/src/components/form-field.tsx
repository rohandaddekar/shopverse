import {
  useController,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { View } from "react-native";

import { Input, type InputProps } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

import { PasswordInput } from "./password-input";

type FormFieldProps<TValues extends FieldValues, TOutput> = Omit<
  InputProps,
  "value" | "onChangeText" | "onBlur" | "invalid"
> & {
  control: Control<TValues, unknown, TOutput>;
  name: FieldPath<TValues>;
  label: string;
  hint?: string; // shown when there is no error
  password?: boolean;
  deps?: FieldPath<TValues>[]; // fields to re-check when this one changes
};

// Label + input + error, connected to React Hook Form.
// Web's register() returns onChange/ref for a DOM <input>, which native
// doesn't have. useController is the version for any other input: it gives
// the value and a setter, and WE pass them to the TextInput.
export function FormField<TValues extends FieldValues, TOutput>({
  control,
  name,
  label,
  hint,
  password = false,
  deps,
  ...inputProps
}: FormFieldProps<TValues, TOutput>) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({
    control,
    name,
    rules: { deps },
  });
  const error = fieldState.error?.message;
  const InputComponent = password ? PasswordInput : Input;

  return (
    <View className="gap-2">
      <Text variant="small">{label}</Text>
      <InputComponent
        // No <label htmlFor> on native: the screen reader reads aria-label.
        aria-label={label}
        {...inputProps}
        ref={ref} // lets React Hook Form focus the first wrong field
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        invalid={Boolean(error)}
      />
      {error ? (
        // aria-live: the screen reader announces the error when it appears.
        <Text aria-live="polite" className="text-destructive text-sm">
          {error}
        </Text>
      ) : (
        hint && <Text variant="muted">{hint}</Text>
      )}
    </View>
  );
}
