import { useEffect } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';
import {
  loadModulesFilter,
  setModulesFilter,
  useModulesFilter,
} from '@/src/modules/filter';

/**
 * Строка фильтра списка модулей в заголовке экрана: без метки, только поле
 * с плейсхолдером. Значение живёт в общем хранилище фильтра, поэтому список
 * сужается сразу, а введённый текст запоминается на устройстве.
 */
export function ModulesFilterField() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { t } = useI18n();
  const filter = useModulesFilter();

  // Прошлый фильтр читаем из SQLite один раз: до этого поле пустое.
  useEffect(() => {
    void loadModulesFilter();
  }, []);

  return (
    <TextInput
      value={filter}
      onChangeText={setModulesFilter}
      placeholder={t('modules.filterPlaceholder')}
      placeholderTextColor={colors.muted}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      maxLength={200}
      style={[
        styles.input,
        { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    width: 150,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 14,
  },
});
