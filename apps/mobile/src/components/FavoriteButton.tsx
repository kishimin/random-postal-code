import type { PostalCode } from "@zipnami/shared";
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  StyleSheet,
  Text,
} from "react-native";
import { usePlaces } from "../hooks/use-places";
import { findFavorite } from "../lib/favorites";
import { placesText } from "../lib/places-text";

/**
 * Adds a result to the favorites, or removes it when it is one. Removing one
 * with a note asks first: the note goes with it and cannot be brought back.
 * @param {object} props - The component props.
 * @param {PostalCode} props.result - The result it is about.
 * @param {string} props.displayed - Its postal code as shown, such as 100-0001.
 * @param {boolean} [props.hasUnsavedNote] - Whether a note is being written.
 */
export const FavoriteButton = ({
  result,
  displayed,
  hasUnsavedNote = false,
}: {
  result: PostalCode;
  displayed: string;
  hasUnsavedNote?: boolean;
}) => {
  const { favorites, addToFavorites, removeFromFavorites } = usePlaces();
  const favorite = findFavorite(favorites, result.postalCode);

  // The change is announced because the button alone shows it, by its label,
  // and neither platform reads a label that changes under the finger.
  const add = () => {
    addToFavorites(result);
    AccessibilityInfo.announceForAccessibility(placesText.added);
  };
  const remove = () => {
    removeFromFavorites(result.postalCode);
    AccessibilityInfo.announceForAccessibility(placesText.removed);
  };
  const confirmRemoval = () => {
    Alert.alert(
      placesText.confirmRemoveHeading,
      placesText.confirmRemoveBody,
      [
        { text: placesText.cancel, style: "cancel" },
        {
          text: placesText.confirmRemove,
          style: "destructive",
          onPress: remove,
        },
      ],
      { cancelable: true },
    );
  };

  const onPress =
    favorite === undefined
      ? add
      : favorite.note === "" && !hasUnsavedNote
        ? remove
        : confirmRemoval;

  return (
    <Pressable
      accessibilityLabel={
        favorite === undefined
          ? placesText.addLabel(displayed)
          : placesText.removeLabel(displayed)
      }
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.label}>
        {favorite === undefined
          ? `☆ ${placesText.add}`
          : `★ ${placesText.remove}`}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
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
