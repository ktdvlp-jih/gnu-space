import React, {useState} from 'react';
import {ActivityIndicator, FlatList, TextInput, TouchableOpacity, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SearchIcon} from '../components/icons';
import {useBuildingSearch, useBuildings} from '../hooks/useBuildings';
import {useUserLocation} from '../hooks/useUserLocation';
import {haversineMeters} from '../lib/geo';
import {formatDistance} from '../lib/nearbyList';
import type {MainTabParamList, RootStackParamList} from '../navigation/types';
import {colors, fonts, radius, shadow} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {useFloatingInsets} from '../ui/useFloatingInsets';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Search'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** 건물 검색(시안): 큰 제목, 캡슐 검색창, 사진 카드 목록. 거리는 현재 위치를 알 때만 보여 준다. */
export function SearchScreen({navigation}: Props) {
  const [query, setQuery] = useState('');
  const {top, aboveTabBar} = useFloatingInsets();
  const {location} = useUserLocation();
  const {data: allBuildings, isLoading: loadingAll, isError, refetch} = useBuildings();
  const {data: searchResults, isLoading: loadingSearch} = useBuildingSearch(query);

  const buildings = query.length > 0 ? searchResults : allBuildings;
  const isLoading = query.length > 0 ? loadingSearch : loadingAll;

  return (
    <View style={{flex: 1, backgroundColor: colors.bg, paddingTop: top + 12}}>
      <View style={{paddingHorizontal: 20, gap: 16, paddingBottom: 12}}>
        <AppText weight="extrabold" size={30} lh={38} accessibilityRole="header">
          건물 검색
        </AppText>
        <View style={[{height: 52, borderRadius: radius.pill, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18}, shadow.card]}>
          <SearchIcon size={20} color={colors.textSub} />
          <TextInput
            style={{flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, height: 52}}
            placeholder="건물명 또는 동 번호"
            placeholderTextColor={colors.textSub}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            returnKeyType="search"
            accessibilityLabel="건물 검색어"
          />
        </View>
      </View>
      {isLoading ? (
        <ActivityIndicator style={{marginTop: 24}} color={colors.primary} />
      ) : isError ? (
        <TouchableOpacity onPress={() => refetch()} style={{alignItems: 'center', marginTop: 24}} accessibilityRole="button">
          <AppText color={colors.danger}>건물 목록을 불러오지 못했습니다. 눌러서 다시 시도</AppText>
        </TouchableOpacity>
      ) : (
        <FlatList
          data={buildings ?? []}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={{paddingHorizontal: 16, paddingBottom: aboveTabBar, gap: 8}}
          ListEmptyComponent={
            <AppText color={colors.textSub} style={{textAlign: 'center', marginTop: 24}}>
              검색 결과가 없습니다.
            </AppText>
          }
          renderItem={({item}) => (
            <TouchableOpacity
              onPress={() => navigation.navigate('BuildingDetail', {buildingId: item.id})}
              accessibilityRole="button"
              style={[{flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: radius.card, backgroundColor: colors.surface}, shadow.card]}>
              <BuildingPhoto url={item.imageUrl} size="thumb" style={{width: 60, height: 60, borderRadius: radius.thumb}} />
              <View style={{flex: 1, gap: 2}}>
                <AppText weight="extrabold" size={17} lh={24} numberOfLines={1}>
                  {item.name}
                </AppText>
                <AppText size={14} color={colors.textSub} numberOfLines={1}>
                  {item.legacyBuildNum}동 · {item.college ?? '기타'}
                </AppText>
              </View>
              {location ? (
                <View style={{height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.primarySoft, justifyContent: 'center'}}>
                  <AppText weight="bold" size={13} color={colors.primary}>
                    {formatDistance(haversineMeters(location.latitude, location.longitude, item.latitude, item.longitude))}
                  </AppText>
                </View>
              ) : null}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}
