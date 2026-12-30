import { Stack } from "expo-router";
import { PlacesProvider } from "../components/PlacesProvider";
import { placesText } from "../lib/places-text";

/** The app's root navigator: one stack, Expo Router's file-based routes. */
export default function RootLayout() {
  return (
    <PlacesProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: "Zipnami" }} />
        <Stack.Screen
          name="favorites"
          options={{ title: placesText.favoritesTitle }}
        />
        <Stack.Screen name="area" options={{ title: placesText.areaTitle }} />
        <Stack.Screen
          name="collection"
          options={{ title: placesText.collectionTitle }}
        />
        <Stack.Screen name="info" options={{ title: "Zipnami について" }} />
      </Stack>
    </PlacesProvider>
  );
}
