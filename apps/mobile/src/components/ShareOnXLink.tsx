import { Pressable, StyleSheet, Text } from "react-native";
import { generatorText } from "../lib/generator-text";

/**
 * Opens X's post composer for the current result (Issue #196,
 * docs/ui-design.md section 6.2).
 * @param {object} props - The component props.
 * @param {() => void} props.onPress - Opens the composer.
 */
export const ShareOnXLink = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityRole="link"
    onPress={onPress}
    style={({ pressed }) => [styles.link, pressed && styles.pressed]}
  >
    <Text style={styles.label}>{generatorText.shareOnXLabel}</Text>
  </Pressable>
);

// The favorite button's look, which sits right above it.
const styles = StyleSheet.create({
  link: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#0F6E9E",
  },
  pressed: { backgroundColor: "#E3F0F7" },
  label: { fontSize: 14, color: "#0F6E9E" },
});
