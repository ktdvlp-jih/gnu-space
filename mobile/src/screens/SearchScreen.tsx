import React, {useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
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
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="건물명 검색"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />
      {isLoading ? (
        <ActivityIndicator style={styles.loader} color="#0066cc" />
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

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff'},
  input: {
    margin: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    fontSize: 16,
  },
  loader: {marginTop: 24},
});
