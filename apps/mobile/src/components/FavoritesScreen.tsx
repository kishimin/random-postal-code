import { useHeaderHeight } from "expo-router/react-navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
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
import type { StorageProblem } from "../lib/storage-problem";
import { AddressLinks } from "./AddressLinks";
import { AlertBox } from "./AlertBox";
import { FavoriteButton } from "./FavoriteButton";
import { MapFailureAlert } from "./MapFailureAlert";
import { StorageProblemAlert } from "./StorageProblemAlert";

/**
 * The note of one favorite while it is being written. It is saved by the
 * button, and also when the person leaves the field or the screen, so going
 * back does not throw the text away. A note over the limit is never saved.
 */
const useNoteDraft = (note: string, onSave: (note: string) => void) => {
  const [draft, setDraft] = useState(note);
  const unsaved = draft !== note;
  const tooLong = isNoteTooLong(draft);
  const toSave = unsaved && !tooLong ? draft : undefined;

  const save = useCallback(() => {
    if (toSave !== undefined) onSave(toSave);
  }, [onSave, toSave]);

  // Leaving the screen unmounts the field without a blur, so the last save is
  // kept at hand for then.
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  }, [save]);
  useEffect(
    () => () => {
      latestSave.current();
    },
    [],
  );

  return {
    draft,
    setDraft,
    unsaved,
    tooLong,
    canSave: toSave !== undefined,
    save,
  };
};

/**
 * The field for a note. The text over the limit is not cut off while typing:
 * Japanese input goes through a conversion that rewriting the field would
 * interrupt, and a pasted text would lose its end without a word.
 */
const NoteEditor = ({
  note,
  displayed,
  problem,
}: {
  note: ReturnType<typeof useNoteDraft>;
  displayed: string;
  problem: StorageProblem | undefined;
}) => {
  const [justSaved, setJustSaved] = useState(false);
  const { draft, canSave, tooLong } = note;
  const excess = noteLength(draft) - NOTE_LIMIT;

  return (
    <View style={styles.note}>
      <TextInput
        accessibilityLabel={placesText.noteLabel(displayed)}
        multiline
        onBlur={() => {
          if (!canSave) return;
          note.save();
          setJustSaved(true);
        }}
        onChangeText={(text) => {
          // Announced once, when the limit is passed: the disabled button
          // would otherwise be the only sign, and a silent one.
          if (!tooLong && isNoteTooLong(text)) {
            AccessibilityInfo.announceForAccessibility(
              placesText.noteTooLong(noteLength(text) - NOTE_LIMIT),
            );
          }
          note.setDraft(text);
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
      {tooLong ? <AlertBox body={placesText.noteTooLong(excess)} /> : null}
      <Pressable
        accessibilityLabel={placesText.saveNoteLabel(displayed)}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSave }}
        disabled={!canSave}
        onPress={() => {
          note.save();
          setJustSaved(true);
          // When the storage could not be read nothing is ever written, so
          // the warning is repeated instead. A write that fails is announced
          // by PlacesProvider right after this.
          AccessibilityInfo.announceForAccessibility(
            problem === "unreadable"
              ? placesText.storageProblem.unreadable
              : placesText.noteSaved,
          );
        }}
        style={({ pressed }) => [
          styles.save,
          pressed && styles.savePressed,
          !canSave && styles.saveDisabled,
        ]}
      >
        <Text style={[styles.saveLabel, !canSave && styles.saveLabelDisabled]}>
          {placesText.saveNote}
        </Text>
      </Pressable>
      {justSaved && problem === undefined ? (
        <Text style={styles.caption}>{placesText.noteSaved}</Text>
      ) : null}
    </View>
  );
};

const FavoriteEntry = ({ favorite }: { favorite: Favorite }) => {
  const { favoritesProblem, saveNote } = usePlaces();
  // One for each favorite, so a failure is shown next to the address that was
  // pressed and not at the other end of a long list.
  const map = useExternalMap();
  const { postalCode } = favorite;
  const saveThisNote = useCallback(
    (text: string) => {
      saveNote(postalCode, text);
    },
    [postalCode, saveNote],
  );
  const note = useNoteDraft(favorite.note, saveThisNote);
  // The shared contract has already accepted the code, so it always formats.
  const displayed = formatPostalCode(postalCode) ?? generatorText.mysteryCode;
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
      <NoteEditor note={note} displayed={readable} problem={favoritesProblem} />
      <FavoriteButton
        result={favorite}
        displayed={readable}
        hasUnsavedNote={note.unsaved}
      />
    </View>
  );
};

/** The favorites route: every result a person kept, with their notes. */
export const FavoritesScreen = () => {
  const { favorites, favoritesProblem } = usePlaces();
  const headerHeight = useHeaderHeight();

  return (
    // Android draws the app edge to edge, so the window does not shrink for
    // the keyboard and a note low on the screen would be typed unseen. iOS
    // does this through the scroll view's own insets below.
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS === "android"}
      keyboardVerticalOffset={headerHeight}
      style={styles.screen}
    >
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
              <FavoriteEntry key={favorite.postalCode} favorite={favorite} />
            ))
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
