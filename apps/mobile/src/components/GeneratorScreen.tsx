import { shareOnXHref, type Address, type PostalCode } from "@zipnami/shared";
import { Link } from "expo-router";
import { useCallback, useEffect } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { mobileConfig } from "../config/env";
import { useAdsStartup } from "../hooks/use-ads-startup";
import { useExternalLink } from "../hooks/use-external-link";
import { useExternalMap } from "../hooks/use-external-map";
import { useGenerationHistory } from "../hooks/use-generation-history";
import { useGenerator } from "../hooks/use-generator";
import { usePlaces } from "../hooks/use-places";
import { areaName } from "../lib/area-name";
import { announcementOf } from "../lib/generator-announcement";
import type { GeneratorState } from "../lib/generator-state";
import { shownResultOf } from "../lib/generator-state";
import { generatorText } from "../lib/generator-text";
import { placesText } from "../lib/places-text";
import { formatPostalCode } from "../lib/postal-code-label";
import { AddressLinks } from "./AddressLinks";
import { AdRegion } from "./AdRegion";
import { AlertBox } from "./AlertBox";
import { FavoriteButton } from "./FavoriteButton";
import { LinkFailureAlert } from "./LinkFailureAlert";
import { MapFailureAlert } from "./MapFailureAlert";
import { PrivacyOptionsButton } from "./PrivacyOptionsButton";
import { ShareOnXLink } from "./ShareOnXLink";
import { StorageProblemAlert } from "./StorageProblemAlert";

const actionLabelOf = (state: GeneratorState): string => {
  switch (state.status) {
    case "idle":
      return generatorText.startAction;
    case "loading":
      return generatorText.loadingAction;
    case "success":
      return generatorText.regenerateAction;
    case "error":
      return generatorText.retryAction;
  }
};

const CurrentResult = ({
  result,
  onOpenMap,
  onShare,
}: {
  result: PostalCode | undefined;
  onOpenMap: (address: Address) => void;
  onShare: (result: PostalCode) => void;
}) => {
  const displayed =
    result === undefined ? undefined : formatPostalCode(result.postalCode);
  return (
    // Labelled but not `accessible`: grouping would make VoiceOver read the
    // label alone and skip the postal code and addresses inside.
    <View
      accessibilityLabel={generatorText.currentResultLabel}
      style={styles.result}
    >
      <Text accessibilityRole="header" style={styles.resultHeading}>
        {generatorText.resultHeading}
      </Text>
      {displayed === undefined || result === undefined ? (
        <Text style={styles.postalCode}>{generatorText.mysteryCode}</Text>
      ) : (
        <>
          <Text
            accessibilityLabel={generatorText.postalCodeLabel(
              displayed.slice(1),
            )}
            style={styles.postalCode}
          >
            {displayed}
          </Text>
          <AddressLinks addresses={result.addresses} onOpen={onOpenMap} />
          <FavoriteButton result={result} displayed={displayed.slice(1)} />
          <ShareOnXLink
            onPress={() => {
              onShare(result);
            }}
          />
        </>
      )}
    </View>
  );
};

/**
 * One past result. Its postal code is read the way the current result's is,
 * and the entry is named so a screen reader can tell which result an address
 * belongs to.
 */
const HistoryEntry = ({
  entry,
  onOpenMap,
}: {
  entry: PostalCode;
  onOpenMap: (address: Address) => void;
}) => {
  const displayed = formatPostalCode(entry.postalCode);
  const readable = displayed?.slice(1);
  return (
    // Labelled but not `accessible`, for the reason the current result is not.
    <View
      accessibilityLabel={
        readable === undefined
          ? undefined
          : generatorText.historyEntryLabel(readable)
      }
      style={styles.entry}
    >
      <Text
        accessibilityLabel={
          readable === undefined
            ? undefined
            : generatorText.postalCodeLabel(readable)
        }
        style={styles.entryCode}
      >
        {displayed ?? generatorText.mysteryCode}
      </Text>
      <AddressLinks addresses={entry.addresses} onOpen={onOpenMap} />
      {readable === undefined ? null : (
        <FavoriteButton result={entry} displayed={readable} />
      )}
    </View>
  );
};

const HistoryList = ({
  history,
  onOpenMap,
}: {
  history: readonly PostalCode[];
  onOpenMap: (address: Address) => void;
}) => (
  <View
    accessibilityLabel={generatorText.historyHeading}
    style={styles.history}
  >
    {history.length === 0 ? (
      <Text style={styles.caption}>{generatorText.historyEmpty}</Text>
    ) : (
      history.map((entry, index) => (
        // A postal code can repeat, so the position is part of the key.
        <HistoryEntry
          key={`${index}:${entry.postalCode}`}
          entry={entry}
          onOpenMap={onOpenMap}
        />
      ))
    )}
  </View>
);

/**
 * The start route's content (Issues #13 and #14): generate a random postal
 * code from the Hono API, show it with every address, keep the recent
 * results on the device, and open any address in the device's map. From here a
 * person also reaches what Issue #191 added: favorites, the area to draw from
 * and the prefecture collection.
 */
export const GeneratorScreen = ({
  apiBaseUrl = mobileConfig.apiBaseUrl,
}: {
  apiBaseUrl?: string | undefined;
}) => {
  const { history, record } = useGenerationHistory();
  const { area, collectFrom, favoritesProblem, collectionProblem } =
    usePlaces();
  const recordResult = useCallback(
    (result: PostalCode) => {
      record(result);
      collectFrom(result);
    },
    [collectFrom, record],
  );
  const { state, generate } = useGenerator(apiBaseUrl, recordResult, area);
  const map = useExternalMap();
  const share = useExternalLink();
  const ads = useAdsStartup();
  const { dismiss: dismissMapFailure } = map;
  const { dismiss: dismissShareFailure, open: openShare } = share;
  const loading = state.status === "loading";

  const generateAgain = useCallback(() => {
    // A failed link belongs to the result it was reported for.
    dismissMapFailure();
    dismissShareFailure();
    generate();
  }, [dismissMapFailure, dismissShareFailure, generate]);

  // The screen reader is an external system the screen keeps in step with
  // the request lifecycle. Each dispatch makes a new state object, so one
  // transition is announced once.
  useEffect(() => {
    const message = announcementOf(state);
    if (message !== undefined) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [state]);

  return (
    // iOS 26 draws the navigation header as translucent glass over the
    // screen; without automatic insets the brand and intro sit under it.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
    >
      <Text accessibilityRole="header" style={styles.brand}>
        {generatorText.brand}
      </Text>
      <Text style={styles.intro}>{generatorText.intro(areaName(area))}</Text>

      <CurrentResult
        result={shownResultOf(state)}
        onOpenMap={map.open}
        onShare={(result) => {
          void openShare(shareOnXHref(result));
        }}
      />

      {state.status === "error" ? (
        <AlertBox
          heading={generatorText.failureHeading}
          body={generatorText.failure[state.failure]}
        />
      ) : null}

      <StorageProblemAlert problem={favoritesProblem ?? collectionProblem} />

      <MapFailureAlert failed={map.failed} failureCount={map.failureCount} />

      <LinkFailureAlert
        heading={generatorText.shareFailureHeading}
        body={generatorText.shareFailureBody}
        failed={share.failed}
        failureCount={share.failureCount}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: loading, disabled: loading }}
        disabled={loading}
        onPress={generateAgain}
        style={({ pressed }) => [
          styles.action,
          (pressed || loading) && styles.actionMuted,
        ]}
      >
        {loading ? <ActivityIndicator color="#FFFFFF" /> : null}
        <Text style={styles.actionLabel}>{actionLabelOf(state)}</Text>
      </Pressable>

      <Link href="/area" style={styles.link}>
        {placesText.areaLink(areaName(area))}
      </Link>
      <Link href="/favorites" style={styles.link}>
        {placesText.favoritesTitle}
      </Link>
      <Link href="/collection" style={styles.link}>
        {placesText.collectionTitle}
      </Link>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionHeading}>
          {generatorText.historyHeading}
        </Text>
        <HistoryList history={history} onOpenMap={map.open} />
      </View>

      <AdRegion
        state={ads.state}
        revision={ads.revision}
        changingPrivacyOptions={ads.changingPrivacyOptions}
      />

      {ads.privacyOptionsRequired ? (
        <PrivacyOptionsButton onPress={ads.openPrivacyOptions} />
      ) : null}

      <Link href="/info" style={styles.link}>
        {generatorText.infoLink}
      </Link>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, alignItems: "stretch" },
  brand: { fontSize: 24, fontWeight: "700", textAlign: "center" },
  intro: { fontSize: 14, textAlign: "center", color: "#526B78" },
  result: { gap: 8, alignItems: "center", paddingVertical: 16 },
  resultHeading: { fontSize: 14, color: "#526B78" },
  postalCode: { fontSize: 36, fontWeight: "700" },
  action: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "#0F6E9E",
  },
  actionMuted: { opacity: 0.7 },
  actionLabel: { fontSize: 16, fontWeight: "700", color: "#FFFFFF" },
  section: { gap: 4 },
  sectionHeading: { fontSize: 16, fontWeight: "700" },
  history: { gap: 12 },
  entry: { gap: 2 },
  entryCode: { fontSize: 20, fontWeight: "700" },
  caption: { fontSize: 12, color: "#526B78" },
  link: { fontSize: 16, color: "#0F6E9E", textAlign: "center", minHeight: 48 },
});
