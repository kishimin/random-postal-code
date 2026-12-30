import { regions, type Area } from "@zipnami/shared";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { usePlaces } from "../hooks/use-places";
import { areaName } from "../lib/area-name";
import { placesText } from "../lib/places-text";

const AreaChoice = ({
  area,
  chosen,
  nested = false,
  onChoose,
}: {
  area: Area | undefined;
  chosen: boolean;
  nested?: boolean;
  onChoose: (area: Area | undefined) => void;
}) => (
  <Pressable
    accessibilityLabel={areaName(area)}
    accessibilityRole="radio"
    accessibilityState={{ checked: chosen }}
    onPress={() => {
      onChoose(area);
    }}
    style={({ pressed }) => [
      styles.choice,
      nested && styles.nested,
      (pressed || chosen) && styles.tinted,
    ]}
  >
    {/* The mark tells the chosen one apart without its colour. */}
    <Text style={styles.mark}>{chosen ? "●" : "○"}</Text>
    <Text style={[styles.name, chosen && styles.chosenName]}>
      {areaName(area)}
    </Text>
  </Pressable>
);

/**
 * The area route: draw from all of Japan, a region or a prefecture. Choosing
 * does not leave the screen, because a screen that changes by itself when a
 * radio button is set takes a screen reader user somewhere unasked.
 */
export const AreaScreen = () => {
  const { area, chooseArea } = usePlaces();

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View
        accessibilityLabel={placesText.areaTitle}
        accessibilityRole="radiogroup"
      >
        <AreaChoice
          area={undefined}
          chosen={area === undefined}
          onChoose={chooseArea}
        />
        {regions.map((region) => (
          <View key={region.id} style={styles.region}>
            <AreaChoice
              area={region.id}
              chosen={area === region.id}
              onChoose={chooseArea}
            />
            {region.prefectures.map(({ code }) => (
              <AreaChoice
                key={code}
                area={code}
                chosen={area === code}
                nested
                onChoose={chooseArea}
              />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16 },
  region: { borderTopWidth: 1, borderTopColor: "#C5D6DF" },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  nested: { marginLeft: 24 },
  tinted: { backgroundColor: "#E3F0F7" },
  mark: { fontSize: 16, color: "#0F6E9E" },
  name: { fontSize: 16, color: "#17323F" },
  chosenName: { fontWeight: "700" },
});
