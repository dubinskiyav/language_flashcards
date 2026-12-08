import { openBrowserAsync } from 'expo-web-browser';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';

/** Веб-версия: там создаются и редактируются модули и карточки. */
const WEB_APP_URL = 'https://langflash.xyz/';

/** Блок справки с заголовком. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

/** Строка списка с маркером. */
function Item({ children }: { children: ReactNode }) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={styles.item}>
      <Text style={[styles.bullet, { color: colors.muted }]}>•</Text>
      <Text style={[styles.itemText, { color: colors.text }]}>{children}</Text>
    </View>
  );
}

/** Справка: где заводятся модули, свайпы, озвучка, прогресс, закачка и очистка данных. */
export default function HelpScreen() {
  const colors = Colors[useColorScheme()];
  const { t } = useI18n();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic">
      <Section title={t('help.addTitle')}>
        <Text style={[styles.text, { color: colors.text }]}>{t('help.addText')}</Text>
        <Pressable
          onPress={() => void openBrowserAsync(WEB_APP_URL)}
          style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.link, { color: colors.tint }]}>{WEB_APP_URL}</Text>
        </Pressable>
      </Section>

      <Section title={t('help.swipeTitle')}>
        <Item>{t('help.swipeUp')}</Item>
        <Item>{t('help.swipeDown')}</Item>
        <Item>{t('help.swipeScroll')}</Item>
        <Item>{t('help.swipeDelete')}</Item>
        <Item>{t('help.swipeCounters')}</Item>
      </Section>

      <Section title={t('help.speechTitle')}>
        <Item>{t('help.speechIcon')}</Item>
        <Item>{t('help.speechStop')}</Item>
        <Item>{t('help.speechMissing')}</Item>
      </Section>

      <Section title={t('help.progressTitle')}>
        <Item>{t('help.progressLocal')}</Item>
        <Item>{t('help.progressDate')}</Item>
        <Item>{t('help.progressReset')}</Item>
      </Section>

      <Section title={t('help.refreshTitle')}>
        <Text style={[styles.text, { color: colors.text }]}>{t('help.refreshText')}</Text>
      </Section>

      <Section title={t('help.downloadTitle')}>
        <Item>{t('help.downloadSave')}</Item>
        <Item>{t('help.downloadDelete')}</Item>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    gap: 8,
    padding: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  linkButton: {
    alignSelf: 'flex-start',
  },
  link: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  item: {
    flexDirection: 'row',
    gap: 8,
  },
  bullet: {
    fontSize: 15,
    lineHeight: 21,
  },
  itemText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
});
