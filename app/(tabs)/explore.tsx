import { StyleSheet } from "react-native";
import { Accordion, AccordionItem } from "@/components/ui/accordion/accordion";
import ParallaxScrollView from "@/components/ui/parallax-scroll-view/parallax-scroll-view";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ThemedView } from "@/components/ui/themed-view/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { Fonts } from "@/constants/theme";

const accordionData = [
  {
    id: "1",
    title: "File-based routing",
    content:
      "This app has two screens:{' '} `app/(tabs)/index.tsx` and `app/(tabs)/explore.tsx`",
  },
  {
    id: "2",
    title: "Images",
    content:
      "Lorem ipsum dolor sit amet consectetur. Netus nunc mauris risus consequat. Libero placerat dignissim consectetur nisl.",
  },
  {
    id: "3",
    title: "Android, iOS, and web support",
    content:
      " You can open this project on Android, iOS, and the web. To open the web version, press{' '} `w`in the terminal running this project.",
  },
];

export default function TabTwoScreen() {
  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: "#D0D0D0", dark: "#353636" }}
      headerImage={
        <IconSymbol
          size={310}
          color="#808080"
          name="chevron.left.forwardslash.chevron.right"
          style={styles.headerImage}
        />
      }
    >
      <ThemedView style={styles.titleContainer}>
        <ThemedText
          type="title"
          style={{
            fontFamily: Fonts.rounded,
          }}
        >
          Explore
        </ThemedText>
      </ThemedView>
      <ThemedText>
        This app includes example code to help you get started.
      </ThemedText>

      <Accordion defaultValue="1" type="multiple">
        {accordionData.map((item) => (
          <AccordionItem key={item.id} value={item.id} trigger={item.title}>
            <ThemedText>{item.content}</ThemedText>
          </AccordionItem>
        ))}
      </Accordion>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  headerImage: {
    color: "#808080",
    bottom: -90,
    left: -35,
    position: "absolute",
  },
  titleContainer: {
    flexDirection: "row",
    gap: 8,
  },
});
