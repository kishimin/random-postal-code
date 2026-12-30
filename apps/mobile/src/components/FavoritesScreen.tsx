import { useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useExternalMap } from "../hooks/use-external-map";
import { usePlaces } from "../hooks/use-places";
import {
  isNoteTooLong,
  NOTE_LIMIT,
  noteLength,
  type Favorite,
} from "../lib/favorites";
import { generatorText } from "../lib/generator-text";
import { placesText } from "../lib/places-text";
import { formatPostalCode } from "../lib/postal-code-label";
import { AddressLinks } from "./AddressLinks";
import { AlertBox } from "./AlertBox";
import { FavoriteButton } from "./FavoriteButton";
import { MapFailureAlert } from "./MapFailureAlert";
import { StorageProblemAlert } from "./StorageProblemAlert";

/**
 * The note of one favorite. The text over the limit is not cut off while
 * typing: Japanese input goes through a conversion that rewriting the field
 * would interrupt, and a pasted text would lose its end without a word.
 */
const NoteEditor = ({
  note,
  displayed,
  onSave,
}: {
  note: string;
  displayed: string;
  onSave: (note: string) => void;
}) => {
  const [draft, setDraft] = useState(note);
  const [justSaved, setJustSaved] = useState(false);
  const tooLong = isNoteTooLong(draft);
  const cannotSave = tooLong || draft === note;

  return (
    <View style={styles.note}>
      <TextInput
        accessibilityLabel={placesText.noteLabel(displayed)}
        multiline
        onChangeText={(text) => {
          setDraft(text);
          setJustSaved(false);
        }}
        placeholder={placesText.notePlaceholder}
        placeholderTextColor="#526B78"
        style={styles.input}
        value={draft}
      />
      <Text style={styles.caption}>
        {placesText.noteCount(noteLength(draft))}
      </Text>
      {tooLong ? (
        <AlertBox
          body={placesText.noteTooLong(noteLength(draft) - NOTE_LIMIT)}
        />
      ) : null}
      <Pressable
        accessibilityLabel={placesText.saveNoteLabel(displayed)}
        accessibilityRole="button"
        accessibilityState={{ disabled: cannotSave }}
        disabled={cannotSave}
        onPress={() => {
          onSave(draft);
          setJustSaved(true);
          AccessibilityInfo.announceForAccessibility(placesText.noteSaved);
        }}
        style={({ pressed }) => [
          styles.save,
          pressed && styles.savePressed,
          cannotSave && styles.saveDisabled,
        ]}
      >
        <Text
          style={[styles.saveLabel, cannotSave && styles.saveLabelDisabled]}
        >
          {placesText.saveNote}
        </Text>
      </Pressable>
      {justSaved ? (
        <Text style={styles.caption}>{placesText.noteSaved}</Text>
      ) : null}
    </View>
  );
};

const FavoriteEntry = ({
  favorite,
  onSaveNote,
}: {
  favorite: Favorite;
  onSaveNote: (postalCode: string, note: string) => void;
}) => {
  // One for each favorite, so a failure is shown next to the address that was
  // pressed and not at the other end of a long list.
  const map = useExternalMap();
  // The shared contract has already accepted the code, so it always formats.
  const displayed =
    formatPostalCode(favorite.postalCode) ?? generatorText.mysteryCode;
  const readable = displayed.slice(1);

  return (
    // Labelled but not `accessible`: grouping would hide what is inside.
    <View
      accessibilityLabel={placesText.favoriteLabel(readable)}
      style={styles.entry}
    >
      <Text
        accessibilityLabel={generatorText.postalCodeLabel(readable)}
        accessibilityRole="header"
        style={styles.code}
      >
        {displayed}
      </Text>
      <AddressLinks
        addresses={favorite.addresses}
        onOpen={(address) => {
          void map.open(address);
        }}
      />
      <MapFailureAlert failed={map.failed} failureCount={map.failureCount} />
      <NoteEditor
        note={favorite.note}
        displayed={readable}
        onSave={(note) => {
          onSaveNote(favorite.postalCode, note);
        }}
      />
      <FavoriteButton result={favorite} displayed={readable} />
    </View>
  );
};

/** The favorites route: every result a person kept, with their notes. */
export const FavoritesScreen = () => {
  const { favorites, favoritesProblem, saveNote } = usePlaces();

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      // The first press on 「メモを保存」 saves; without this it would only
      // close the keyboard.
      keyboardShouldPersistTaps="handled"
    >
      <StorageProblemAlert problem={favoritesProblem} />
      <View
        accessibilityLabel={placesText.favoritesLabel}
        style={styles.container}
      >
        {favorites.length === 0 ? (
          <Text style={styles.empty}>{placesText.favoritesEmpty}</Text>
        ) : (
          favorites.map((favorite) => (
            <FavoriteEntry
              key={favorite.postalCode}
              favorite={favorite}
              onSaveNote={saveNote}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 12, gap: 16 },
  empty: { fontSize: 16, color: "#526B78" },
  entry: {
    gap: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C5D6DF",
    backgroundColor: "#FFFFFF",
  },
  code: { fontSize: 24, fontWeight: "700", textAlign: "center" },
  note: { gap: 4 },
  input: {
    minHeight: 72,
    padding: 12,
    fontSize: 16,
    textAlignVertical: "top",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#526B78",
    color: "#17323F",
  },
  caption: { fontSize: 12, color: "#526B78", textAlign: "right" },
  save: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 22,
    backgroundColor: "#0F6E9E",
  },
  savePressed: { opacity: 0.7 },
  saveDisabled: { backgroundColor: "#E3EBEF" },
  saveLabel: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  saveLabelDisabled: { color: "#526B78" },
});
