import type { Address } from "@zipnami/shared";
import { Pressable, StyleSheet, Text } from "react-native";
import { generatorText } from "../lib/generator-text";
import { fullAddressText } from "../lib/map-url";

/** One address, which opens in the device's map when pressed. */
const AddressLink = ({
  address,
  onOpen,
}: {
  address: Address;
  onOpen: (address: Address) => void;
}) => {
  const text = fullAddressText(address);
  return (
    <Pressable
      accessibilityLabel={generatorText.mapLinkLabel(text)}
      accessibilityRole="link"
      onPress={() => {
        onOpen(address);
      }}
      // A tint, not lower opacity: opacity would take the text below AA
      // while the finger is down (docs/ui-design.md section 6.1).
      style={({ pressed }) => [
        styles.addressLink,
        pressed && styles.addressLinkPressed,
      ]}
    >
      <Text style={styles.address}>{text}</Text>
    </Pressable>
  );
};

/** Every address of a postal code. */
export const AddressLinks = ({
  addresses,
  onOpen,
}: {
  addresses: readonly Address[];
  onOpen: (address: Address) => void;
}) =>
  addresses.map((address, index) => (
    // One postal code can list the same town twice in Japan Post's data, so
    // the position is part of the key.
    <AddressLink
      key={`${index}:${fullAddressText(address)}`}
      address={address}
      onOpen={onOpen}
    />
  ));

const styles = StyleSheet.create({
  // Underlined like the Web's map link, so colour is not the only cue.
  address: {
    fontSize: 16,
    textAlign: "center",
    color: "#0F6E9E",
    textDecorationLine: "underline",
  },
  addressLink: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  // #0F6E9E on this tint is 4.8:1.
  addressLinkPressed: { backgroundColor: "#E3F0F7" },
});
