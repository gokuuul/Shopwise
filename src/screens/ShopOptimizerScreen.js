import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { MaterialIcons } from "@expo/vector-icons";
import { Colors, Lottie } from "../contants";
import * as Location from "expo-location";
import { ItemService } from "../services";
import LottieView from "lottie-react-native";
import { calculateDistance, findOptimalRoute } from "../utils/Map";
import { fetchContinuousDirectionFromORS } from "../services/MapDirectionService";

const ShopOptimizerScreen = ({ route }) => {
  const { cartItems } = route.params;
  const [optimizedAlternatives, setOptimizedAlternatives] = useState([]);
  const [totalSavings, setTotalSavings] = useState(0);
  const [optimalRoute, setOptimalRoute] = useState([]);
  const [selectedView, setSelectedView] = useState("list");
  const [currentLocation, setCurrentLocation] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRouteDetails, setShowRouteDetails] = useState(false);
  const [routeCoordinates, setRouteCoordinates] = useState([]);

  useEffect(() => {
    getItems();
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("Permission to access location was denied");
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location.coords);
    })();
  }, []);

  const getItems = async () => {
    try {
      const response = await ItemService.getItems();
      if (response?.status) {
        setAllProducts(response.data);
      }
    } catch (error) {
      console.error("Error getting items:", error);
    }
  };

  const getDirectionsFromORS = async (stops) => {
    try {
      if (!currentLocation || stops.length === 0) return;
      
      const coordinates = [
        [currentLocation.longitude, currentLocation.latitude],
        ...stops.map((stop) => [stop.coordinates.lng, stop.coordinates.lat]),
      ];

      const data = await fetchContinuousDirectionFromORS(coordinates);
      if (data.features && data.features.length > 0) {
        const routeCoords = data.features[0].geometry.coordinates.map(
          (coord) => ({
            latitude: coord[1],
            longitude: coord[0],
          })
        );

        setRouteCoordinates(routeCoords);
      } else if (data.error) {
        console.error("Route error:", data.error.message);
        const straightLineCoords = coordinates.map((coord) => ({
          latitude: coord[1],
          longitude: coord[0],
        }));
        setRouteCoordinates(straightLineCoords);
      }
    } catch (error) {
      console.error("Error getting directions:", error);
      const straightLineCoords = [
        {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
        },
        ...stops.map((stop) => ({
          latitude: stop.coordinates.lat,
          longitude: stop.coordinates.lng,
        })),
      ];
      setRouteCoordinates(straightLineCoords);
    }
  };

  useEffect(() => {
    // Find better alternatives for each cart item
    const findAlternatives = () => {
      let alternatives = [];
      let savings = 0;

      cartItems.forEach((cartItem) => {
        const currentPrice = parseFloat(cartItem.item.price);
        const currentLocation = cartItem.shop.coordinates;

        // Find better options
        const betterOptions = allProducts
          .filter((product) => {
            if (product.name !== cartItem.item.name) return false;
            if (product._id === cartItem.item._id) return false;

            const distance = calculateDistance(
              currentLocation.lat,
              currentLocation.lng,
              product.shop.coordinates.lat,
              product.shop.coordinates.lng
            );

            const price = parseFloat(product.price);

            // Better option if: cheaper price or similar price but closer location
            return (
              price < currentPrice ||
              (price <= currentPrice * 1.1 && distance < 3) // Within 10% price range and 3km
            );
          })
          .map((product) => ({
            ...product,
            savings: currentPrice - parseFloat(product.price),
            distance: calculateDistance(
              currentLocation.lat,
              currentLocation.lng,
              product.shop.coordinates.lat,
              product.shop.coordinates.lng
            ),
          }))
          .sort((a, b) => b.savings - a.savings);

        alternatives.push({
          original: cartItem,
          betterOptions,
        });

        if (betterOptions.length > 0) {
          savings += betterOptions[0].savings;
        }
      });

      setOptimizedAlternatives(alternatives);
      setTotalSavings(savings);

      // Calculate route including all products (both with and without alternatives)
      const stops = alternatives.map((alt) => {
        // If better options exist, use the best one
        if (alt.betterOptions.length > 0) {
          const bestOption = alt.betterOptions[0];
          return {
            ...bestOption.shop,
            coordinates: bestOption.shop.coordinates,
            item: bestOption,
          };
        }
        // If no better options, use the original product location
        return {
          ...alt.original.shop,
          coordinates: alt.original.shop.coordinates,
          item: alt.original.item,
        };
      });

      const route = findOptimalRoute(currentLocation, stops);
      setOptimalRoute(route);

      // Get directions for the optimal route
      getDirectionsFromORS(route);

      setLoading(false);
    };

    if (currentLocation) {
      findAlternatives();
    }
  }, [cartItems, allProducts, currentLocation]);

  const handleViewChange = (view) => {
    setSelectedView(view);
    if (view === "map") {
      setShowRouteDetails(true);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LottieView
          source={Lottie.MAP_LOADING}
          autoPlay
          loop
          style={{ width: 300, height: 300 }}
        />
        <Text style={{ fontSize: 18 }}>Loading products...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Shopwise </Text>
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              selectedView === "list" && styles.toggleButtonActive,
            ]}
            onPress={() => handleViewChange("list")}
          >
            <MaterialIcons
              name="list"
              size={24}
              color={selectedView === "list" ? "#fff" : "#000"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              selectedView === "map" && styles.toggleButtonActive,
            ]}
            onPress={() => handleViewChange("map")}
          >
            <MaterialIcons
              name="map"
              size={24}
              color={selectedView === "map" ? "#fff" : "#000"}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.savingsSummary}>
        <Text style={styles.savingsText}>
          Potential Savings: ₹{totalSavings.toFixed(2)}
        </Text>
      </View>

      {selectedView === "list" ? (
        <ScrollView style={styles.scrollContainer}>
          {optimizedAlternatives.map((alternative, index) => (
            <View key={index} style={styles.card}>
              <View style={styles.originalItem}>
                <Image
                  source={{
                    uri: `${process.env.EXPO_PUBLIC_BACKEND_URL}/uploads/${alternative.original.item.image}`,
                  }}
                  style={styles.productImage}
                />
                <View style={styles.itemDetails}>
                  <Text style={styles.itemName}>
                    {alternative.original.item.name}
                  </Text>
                  <Text style={styles.currentPrice}>
                    Current: ₹{alternative.original.item.price}
                  </Text>
                  <Text style={styles.shopName}>
                    at {alternative.original.shop.shopName}
                  </Text>
                </View>
              </View>

              <View style={styles.betterOptions}>
                {alternative.betterOptions.length > 0 ? (
                  <>
                    <Text style={styles.betterOptionsTitle}>
                      Better Options:
                    </Text>
                    {alternative.betterOptions
                      .slice(0, 2)
                      .map((option, idx) => (
                        <View key={idx} style={styles.betterOption}>
                          <View style={styles.optionDetails}>
                            <Text style={styles.optionPrice}>
                              ₹{option.price}
                            </Text>
                            <Text style={styles.optionShop}>
                              {option.shop.shopName}
                            </Text>
                            <Text style={styles.optionDistance}>
                              {option.shop?.location},{" "}
                              {option.distance.toFixed(1)}km away
                            </Text>
                          </View>
                          <View style={styles.savings}>
                            <Text style={styles.savingsAmount}>
                              Save ₹{option.savings.toFixed(2)}
                            </Text>
                          </View>
                        </View>
                      ))}
                  </>
                ) : (
                  <View style={styles.bestPriceMessage}>
                    <Text style={styles.bestPriceText}>
                      This is already the best price available!
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: currentLocation.latitude,
              longitude: currentLocation.longitude,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            }}
          >
            <Marker
              coordinate={currentLocation}
              pinColor="blue"
              title="Your Location"
            />

            {optimalRoute.map((stop, index) => {
              const isOriginalProduct = !optimizedAlternatives.find(
                (alt) =>
                  alt.betterOptions.length > 0 &&
                  alt.betterOptions[0].shop.coordinates.lat ===
                    stop.coordinates.lat &&
                  alt.betterOptions[0].shop.coordinates.lng ===
                    stop.coordinates.lng
              );

              return (
                <Marker
                  key={index}
                  coordinate={{
                    latitude: stop.coordinates.lat,
                    longitude: stop.coordinates.lng,
                  }}
                  title={`${index + 1}. ${stop.shopName}`}
                  description={`Buy: ${stop.item?.name}${
                    isOriginalProduct
                      ? " (Original location)"
                      : " (Better price)"
                  }`}
                  pinColor={isOriginalProduct ? "orange" : "red"}
                >
                  {showRouteDetails && (
                    <View style={styles.markerLabel}>
                      <Text style={styles.markerNumber}>{index + 1}</Text>
                    </View>
                  )}
                </Marker>
              );
            })}

            {showRouteDetails && routeCoordinates.length > 0 && (
              <Polyline
                coordinates={routeCoordinates}
                strokeColor="#007AFF"
                strokeWidth={3}
              />
            )}
          </MapView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#fff",
    elevation: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#f0f0f0",
    borderRadius: 20,
    padding: 4,
  },
  toggleButton: {
    padding: 8,
    borderRadius: 16,
    marginHorizontal: 4,
  },
  toggleButtonActive: {
    backgroundColor: Colors.DEFAULT_GREEN,
  },
  savingsSummary: {
    padding: 16,
    backgroundColor: "#E8F5E9",
    marginBottom: 8,
  },
  savingsText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2E7D32",
  },
  scrollContainer: {
    flex: 1,
  },
  card: {
    backgroundColor: "#fff",
    margin: 8,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
  originalItem: {
    flexDirection: "row",
    marginBottom: 16,
  },
  productImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  itemDetails: {
    marginLeft: 16,
    flex: 1,
  },
  itemName: {
    fontSize: 18,
    fontWeight: "bold",
  },
  currentPrice: {
    fontSize: 16,
    color: "#666",
  },
  shopName: {
    fontSize: 14,
    color: "#666",
  },
  betterOptions: {
    borderTopWidth: 1,
    borderTopColor: "#eee",
    paddingTop: 16,
  },
  betterOptionsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 8,
  },
  betterOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 8,
    backgroundColor: "#F5F5F5",
    borderRadius: 8,
    marginBottom: 8,
  },
  optionDetails: {
    flex: 1,
  },
  optionPrice: {
    fontSize: 16,
    fontWeight: "bold",
  },
  optionShop: {
    fontSize: 14,
    color: "#666",
  },
  optionDistance: {
    fontSize: 12,
    color: "#666",
  },
  savings: {
    backgroundColor: "#E8F5E9",
    padding: 8,
    borderRadius: 8,
  },
  savingsAmount: {
    color: "#2E7D32",
    fontWeight: "bold",
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    width: Dimensions.get("window").width,
    height: "100%",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.DEFAULT_WHITE,
  },
  bestPriceMessage: {
    backgroundColor: "#FFF3E0",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  bestPriceText: {
    color: "#E65100",
    fontSize: 14,
    fontWeight: "bold",
  },
  optimalRouteButton: {
    backgroundColor: Colors.DEFAULT_GREEN,
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  optimalRouteButtonText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
  },
  markerLabel: {
    backgroundColor: "#007AFF",
    borderRadius: 15,
    padding: 5,
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  markerNumber: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  savingsSummary: {
    padding: 16,
    backgroundColor: "#E8F5E9",
    marginBottom: 8,
  },
});

export default ShopOptimizerScreen;
