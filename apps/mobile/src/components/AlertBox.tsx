import { StyleSheet, Text, View } from "react-native";

/**
 * A problem a person should know about. `accessible` makes it one element, so
 * TalkBack and VoiceOver read the heading and the explanation together when
 * focused. It has no live region: whoever shows it announces it on both
 * platforms, and a live region would make TalkBack read it twice.
 */
export const AlertBox = ({
  heading,
  body,
}: {
  heading?: string;
  body: string;
}) => (
  <View accessible accessibilityRole="alert" style={styles.alert}>
    {heading === undefined ? null : (
      <Text style={styles.heading}>{heading}</Text>
    )}
    <Text style={styles.body}>{body}</Text>
  </View>
);

const styles = StyleSheet.create({
  alert: {
    gap: 4,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FDECEC",
  },
  heading: { fontSize: 16, fontWeight: "700", color: "#8A1C1C" },
  body: { fontSize: 14, color: "#8A1C1C" },
});
