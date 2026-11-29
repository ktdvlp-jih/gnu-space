import React, {useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  TextInput,
  View,
} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {BuildingListItem} from '../components/BuildingListItem';
import {useBuildingSearch, useBuildings} from '../hooks/useBuildings';
import type {MainTabParamList, RootStackParamList} from '../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Search'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function SearchScreen({navigation}: Props) {
  const [query, setQuery] = useState('');
  const {data: allBuildings, isLoading: loadingAll} = useBuildings();
  const {data: searchResults, isLoading: loadingSearch} = useBuildingSearch(query);

  const buildings = query.length > 0 ? searchResults : allBuildings;
  const isLoading = query.length > 0 ? loadingSearch : loadingAll;

  return (
    <View className="flex-1 bg-white">
      <TextInput
        className="m-3 p-3 border border-[#ccc] rounded-lg text-[16px]"
        placeholder="건물명 검색"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />
      {isLoading ? (
        <ActivityIndicator className="mt-6" color="#0066cc" />
      ) : (
        <FlatList
          data={buildings ?? []}
          keyExtractor={item => String(item.id)}
          renderItem={({item}) => (
            <BuildingListItem
              building={item}
              onPress={() =>
                navigation.navigate('BuildingDetail', {buildingId: item.id})
              }
            />
          )}
        />
      )}
    </View>
  );
}
