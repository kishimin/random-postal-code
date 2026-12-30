import { prefectures, regions, type Region } from "@zipnami/shared";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { usePlaces } from "../hooks/use-places";
import { placesText } from "../lib/places-text";
import type { PrefectureCode } from "../lib/prefecture-collection";
import { StorageProblemAlert } from "./StorageProblemAlert";

const PrefectureEntry = ({
  name,
  collected,
}: {
  name: string;
  collected: boolean;
}) => {
  const status = collected ? placesText.collected : placesText.notCollected;
  return (
    // One element for a screen reader: the name and whether it has come up.
    <View
      accessible
      accessibilityLabel={`${name} ${status}`}
      style={[styles.prefecture, collected && styles.prefectureCollected]}
    >
      <Text style={[styles.name, collected && styles.nameCollected]}>
        {name}
      </Text>
      {/* The words and the mark tell the two apart without the colour. */}
      <Text style={styles.status}>{collected ? `✓ ${status}` : status}</Text>
    </View>
  );
};

const RegionSection = ({
  region,
  collected,
}: {
  region: Region;
  collected: readonly PrefectureCode[];
}) => {
  const count = region.prefectures.filter(({ code }) =>
    collected.includes(code),
  ).length;
  return (
    <View style={styles.region}>
      <Text accessibilityRole="header" style={styles.regionName}>
        {placesText.regionProgress(
          region.name,
          count,
          region.prefectures.length,
        )}
      </Text>
      <View style={styles.prefectures}>
        {region.prefectures.map(({ code, name }) => (
          <PrefectureEntry
            key={code}
            name={name}
            collected={collected.includes(code)}
          />
        ))}
      </View>
    </View>
  );
};

/** The collection route: which of the 47 prefectures have come up. */
export const CollectionScreen = () => {
  const { collected, collectionProblem } = usePlaces();
  const progress = placesText.collectionProgress(
    collected.length,
    prefectures.length,
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
    >
      <StorageProblemAlert problem={collectionProblem} />
      <Text
        accessibilityLabel={progress}
        accessibilityRole="header"
        style={styles.progress}
      >
        {progress}
      </Text>
      <Text style={styles.hint}>{placesText.collectionHint}</Text>
      {regions.map((region) => (
        <RegionSection key={region.id} region={region} collected={collected} />
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16 },
  progress: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  hint: { fontSize: 14, color: "#526B78", textAlign: "center" },
  region: { gap: 8 },
  regionName: { fontSize: 16, fontWeight: "700" },
  prefectures: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  prefecture: {
    minWidth: 96,
    padding: 8,
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#526B78",
  },
  prefectureCollected: {
    borderStyle: "solid",
    borderColor: "#0F6E9E",
    backgroundColor: "#E3F0F7",
  },
  name: { fontSize: 16, color: "#526B78" },
  nameCollected: { fontWeight: "700", color: "#17323F" },
  status: { fontSize: 12, color: "#526B78" },
});
