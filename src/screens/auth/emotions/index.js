import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import AuthLayout from '../../../components/layout/AuthLayout';
import Button from '../../../components/button';
import styles from './styles';
import MIcon from '../../../components/svgs';
import OnboardingHeader from '../../../components/onboarding/header';
import { EMOTIONS } from '../../../constants/emotions/data';
import { useGetEmotionsQuery } from '../../../state/api';
import { nameOf } from '../../../state/reads/shape';
import { setRegistration } from '../draft';
import { useT } from '../../../locales/useT';


const EmotionsScreen = ({ navigation }) => {
  const t = useT();
  const [selectedIds, setSelectedIds] = useState([]);
  const { data: remoteEmotions } = useGetEmotionsQuery();
  // Names and ids from the server; icons and colours stay the app's own.
  const emotions = remoteEmotions?.length
    ? remoteEmotions.map((item, index) => {
        const style = EMOTIONS[index % EMOTIONS.length];
        return {
          ...style,
          id: item?.id ?? style.id,
          title: nameOf(item) || style.title,
        };
      })
    : EMOTIONS;
  const MAX = 3;

  const handleContinue = () => {
    setRegistration({
      emotions: emotions.filter(item => selectedIds.includes(item.id)),
    });
    navigation.navigate('Information');
  };
  const toggleSelect = id => {
    setSelectedIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(item => item !== id);
      }

      if (prev.length >= MAX) {
        return prev;
      }

      return [...prev, id];
    });
  };

  return (
    <AuthLayout showLogo={false}>
      <View>
        <OnboardingHeader
          currentStep={4}
          totalSteps={5}
          onBack={() => navigation.goBack()}
        />
        <Text style={styles.title}>{t('Ինչ ես ուզում զգալ')}</Text>
        <Text style={styles.subtitle}>{t('Մինչև 3 տարբերակ')}</Text>

        <View style={styles.container}>
          {emotions.map(item => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.item,
                  isSelected && {
                    backgroundColor: item.backgroundColor,
                    borderColor: item.backgroundColor,
                  },
                ]}
                onPress={() => toggleSelect(item.id)}
              >
                <MIcon name={item.icon} color={isSelected && item.color} />
                <Text style={[styles.text, isSelected && { color: item.color }]}>
                  {t(item.title)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.hintRow}>
          <Text style={styles.hintMark}>!</Text>
          <Text style={styles.hint}>{t('Կարող եք փոխել ցանկացած ժամանակ')}</Text>
        </View>
      </View>
      <Button
        label="Շարունակել"
        onPress={handleContinue}
        disabled={selectedIds.length === 0}
        style={styles.button}
      />
    </AuthLayout>
  );
};

export default EmotionsScreen;
