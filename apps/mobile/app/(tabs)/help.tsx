import { openBrowserAsync } from 'expo-web-browser';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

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

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic">
      <Section title="Добавление модулей и карточек">
        <Text style={[styles.text, { color: colors.text }]}>
          Модули и карточки в модулях добавляются в веб-версии:
        </Text>
        <Pressable
          onPress={() => void openBrowserAsync(WEB_APP_URL)}
          style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.link, { color: colors.tint }]}>{WEB_APP_URL}</Text>
        </Pressable>
      </Section>

      <Section title="Свайпы при изучении">
        <Item>Свайп вверх — карточка выучена, больше не появится.</Item>
        <Item>Свайп вниз — карточка не выучена, будет появляться, пока не будет выучена.</Item>
        <Item>Если текст не помещается в карточку, свайп вверх и вниз сначала прокручивает его.</Item>
        <Item>
          Нажатие на счётчик «Не изучено» — то же, что свайп вниз, на «Изучено» — то же, что
          свайп вверх.
        </Item>
      </Section>

      <Section title="Озвучка">
        <Item>
          Значок динамика в правом верхнем углу карточки читает видимую сторону голосом устройства
          — без интернета. Язык берётся из настроек модуля.
        </Item>
        <Item>
          Пока текст звучит, значок подсвечен: нажатие на него останавливает озвучку. Переворот
          карточки и переход к следующей останавливают чтение сами.
        </Item>
        <Item>
          Перечёркнутый динамик означает, что в системе нет голоса для этого языка — поставьте его
          в настройках: Android — «Языки → Синтез речи → Установить голосовые данные», iOS —
          «Универсальный доступ → Устная речь → Голоса».
        </Item>
      </Section>

      <Section title="Прогресс">
        <Item>Прогресс хранится только на этом устройстве и не связан с веб-версией.</Item>
        <Item>
          Дата справа в списке модулей — когда вы последний раз отвечали по карточкам модуля
          (любой ответ, включая «Не изучено»; открытие изучения без ответов дату не ставит):
          зелёная — выучен полностью, красная — начат.
        </Item>
        <Item>После «Очистить прогресс» дата пропадает до первого ответа.</Item>
      </Section>

      <Section title="Обновление списка модулей">
        <Text style={[styles.text, { color: colors.text }]}>
          Для обновления списка модулей потяните вниз.
        </Text>
      </Section>

      <Section title="Закачка и очистка">
        <Item>
          «Настройки → Скачать все модули и карточки» кладёт данные на устройство — дальше можно
          учиться без интернета. Галочка «С изображениями» качает ещё и картинки карточек.
        </Item>
        <Item>
          «Настройки → Удалить данные» стирает модули, карточки и прогресс с устройства (с
          галочкой — и картинки) и освобождает место. Сервер и веб-версия не меняются: данные можно
          скачать заново.
        </Item>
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
