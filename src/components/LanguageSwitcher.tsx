import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const changeLanguage = (language: string) => {
    i18n.changeLanguage(language);
  };

  const getCurrentLanguage = () => {
    return i18n.language;
  };

  const languages = [
    { code: 'en', name: 'EN' },
    { code: 'el', name: 'ΕΛ' },
    { code: 'ru', name: 'RU' },
  ];

  return (
    <View style={styles.container}>
      {languages.map((language) => (
        <TouchableOpacity
          key={language.code}
          style={[
            styles.languageButton,
            getCurrentLanguage() === language.code && styles.activeLanguageButton,
          ]}
          onPress={() => changeLanguage(language.code)}
        >
          <Text
            style={[
              styles.languageText,
              getCurrentLanguage() === language.code && styles.activeLanguageText,
            ]}
          >
            {language.name}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    padding: 4,
    marginRight: 10,
  },
  languageButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginHorizontal: 2,
  },
  activeLanguageButton: {
    backgroundColor: '#007AFF',
  },
  languageText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  activeLanguageText: {
    color: '#fff',
  },
});
