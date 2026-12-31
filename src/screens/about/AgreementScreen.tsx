import React, {useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Glyph} from '../../components/Glyph';
import {useTheme} from '../../context';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont} from '../../constants';
import termsData from '../../content/terms.json';
import {Bullet, Card, InfoScreen, RichText, SectionTitle, useMuted} from './blocks';

// A block is a numbered clause, a paragraph or a sub-heading; a list item can carry sub-items.
type Block = {n?: string; t?: string; h?: string; ul?: (string | (string | string[])[])[]};
type Part = {id: string; tag: string; title: string; en: string; blocks: Block[]};
type Terms = {
  title: string;
  en: string;
  company: string;
  office: string;
  footnote: string;
  law: string;
  keyPoints: {text: string; ref: string; where: string}[];
  parts: Part[];
};

const terms = termsData as unknown as Terms;

function Clause({block}: {block: Block}) {
  const {colors} = useTheme();
  const muted = useMuted();
  if (block.h) {
    return <RichText text={block.h} style={[styles.subheading, {color: colors.primary}]} />;
  }
  return (
    <View style={styles.clause}>
      {!!block.n && <Text style={[styles.number, {color: colors.text}]}>{block.n}</Text>}
      <View style={styles.flex}>
        {!!block.t && <RichText text={block.t} style={[styles.body, {color: colors.text}]} />}
        {block.ul?.map((item, index) => {
          const [text, sub] = Array.isArray(item) ? (item as [string, string[]]) : [item, [] as string[]];
          return (
            <View key={index} style={styles.item}>
              <Bullet text={text} />
              {sub.map(line => (
                <RichText key={line} text={`– ${line}`} style={[styles.sub, {color: muted}]} />
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function AgreementScreen() {
  const {colors} = useTheme();
  const muted = useMuted();
  const [open, setOpen] = useState<string[]>([]);
  const scrollRef = useRef<ScrollView>(null);
  const listTop = useRef(0);
  const partTops = useRef<Record<string, number>>({});
  const allOpen = open.length === terms.parts.length;
  const toggle = (id: string) => setOpen(ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]));

  function showPart(id: string) {
    setOpen(ids => (ids.includes(id) ? ids : [...ids, id]));
    scrollRef.current?.scrollTo({y: listTop.current + partTops.current[id], animated: true});
  }

  return (
    <InfoScreen title="सेवा प्रदाता अनुबंध" scrollRef={scrollRef}>
      <Card>
        <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>{terms.title}</Text>
        <Text style={[styles.body, {color: muted}]}>{terms.en}</Text>
        <Text style={[styles.note, {color: muted}]}>Momkidcare® और सेवा प्रदाता के बीच</Text>
      </Card>

      <SectionTitle>मुख्य बातें</SectionTitle>
      <Card>
        {terms.keyPoints.map(point => (
          <TouchableOpacity key={point.text} accessibilityRole="button" style={styles.key} onPress={() => showPart(point.ref)}>
            <View style={styles.flex}>
              <Text style={[styles.body, {color: colors.text}]}>{point.text}</Text>
              <Text style={[styles.note, {color: colors.primary}]}>{point.where}</Text>
            </View>
            <Glyph name="next" size={scaleFont(16)} color={muted} />
          </TouchableOpacity>
        ))}
      </Card>

      <View style={styles.bar}>
        <SectionTitle>पूरा अनुबंध</SectionTitle>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.all}
          onPress={() => setOpen(allOpen ? [] : terms.parts.map(part => part.id))}>
          <Text style={[styles.allText, {color: colors.primary}]}>{allOpen ? 'सब बंद करें' : 'सब खोलें'}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.parts} onLayout={event => (listTop.current = event.nativeEvent.layout.y)}>
        {terms.parts.map(part => {
          const expanded = open.includes(part.id);
          return (
            <View key={part.id} onLayout={event => (partTops.current[part.id] = event.nativeEvent.layout.y)}>
              <Card>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{expanded}}
                  style={styles.head}
                  onPress={() => toggle(part.id)}>
                  {!!part.tag && (
                    <Text style={[styles.tag, {color: colors.primary, backgroundColor: colors.iconCircleBackground}]}>
                      {part.tag}
                    </Text>
                  )}
                  <View style={styles.flex}>
                    <Text style={[styles.bold, {color: colors.text}]}>{part.title}</Text>
                    <Text style={[styles.note, {color: muted}]}>{part.en}</Text>
                  </View>
                  <View style={expanded && styles.flipped}>
                    <Glyph name="chevron" size={scaleFont(18)} color={muted} />
                  </View>
                </TouchableOpacity>
                {expanded && part.blocks.map((block, index) => <Clause key={index} block={block} />)}
              </Card>
            </View>
          );
        })}
      </View>

      <Text style={[styles.law, {color: colors.text}]}>{terms.law}</Text>
      <View style={styles.foot}>
        <Text style={[styles.note, styles.center, {color: muted}]}>{terms.company}</Text>
        <Text style={[styles.note, styles.center, {color: muted}]}>{terms.office}</Text>
        <Text style={[styles.note, styles.center, {color: muted}]}>{terms.footnote}</Text>
      </View>
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  center: {textAlign: 'center'},
  title: {...Typography.bodyBold, fontSize: FontSizes.subtitle2},
  body: {...Typography.body},
  bold: {...Typography.bodyBold},
  note: {...Typography.caption},
  key: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48},
  bar: {flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between'},
  all: {minHeight: 44, justifyContent: 'flex-end', paddingBottom: Spacing.sm},
  allText: {...Typography.bodyBold},
  parts: {gap: Spacing.sm},
  head: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 44},
  tag: {...Typography.bodyBold, minWidth: scaleFont(26), textAlign: 'center', borderRadius: BorderRadius.sm},
  flipped: {transform: [{rotate: '180deg'}]},
  subheading: {...Typography.bodyBold, marginTop: Spacing.sm},
  clause: {flexDirection: 'row', gap: Spacing.sm},
  number: {...Typography.bodyBold, minWidth: scaleFont(24)},
  item: {marginTop: Spacing.xs},
  sub: {...Typography.caption, marginLeft: scaleFont(26)},
  law: {...Typography.bodyBold, textAlign: 'center', marginTop: Spacing.lg},
  foot: {gap: Spacing.xs, marginTop: Spacing.md},
});
