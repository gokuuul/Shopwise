import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  TouchableOpacity,
  Animated,
  Dimensions,
  Alert,
} from "react-native";
import { Separator } from "../components";
import { Colors, Fonts } from "../contants";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useDispatch, useSelector } from "react-redux";
import { CartAction } from "../actions";
import { ShopService } from "../services";
const { width } = Dimensions.get("window");

const ItemScreen = ({ route, navigation }) => {
  const { item } = route.params;
  const scrollY = new Animated.Value(0);
  const dispatch = useDispatch();
  const [isAddedToCart, setIsAddedToCart] = useState(false);
  const cart = useSelector((state) => state?.cartState?.cart);

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const floatingHeaderOpacity = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const imageScale = scrollY.interpolate({
    inputRange: [-100, 0, 100],
    outputRange: [1.2, 1, 0.8],
    extrapolate: "clamp",
  });

  useEffect(() => {
    const isItemInCart = cart?.cartItems?.some(
      (cartItem) => cartItem.item._id === item._id
    );
    setIsAddedToCart(isItemInCart);
  }, [cart, item._id]);

  const renderHeader = () => (
    <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color={Colors.DEFAULT_BLACK} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>{item.name}</Text>
      <TouchableOpacity>
        <Ionicons name="heart-outline" size={24} color={Colors.DEFAULT_BLACK} />
      </TouchableOpacity>
    </Animated.View>
  );

  const renderFloatingHeader = () => (
    <Animated.View style={[styles.floatingHeader, { opacity: floatingHeaderOpacity }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Ionicons name="arrow-back" size={24} color={Colors.DEFAULT_WHITE} />
      </TouchableOpacity>
      <TouchableOpacity style={styles.favoriteButton}>
        <Ionicons name="heart-outline" size={24} color={Colors.DEFAULT_WHITE} />
      </TouchableOpacity>
    </Animated.View>
  );

  const handleAddToCart = (itemId) => {
    dispatch(CartAction.addToCart({ itemId }));
    setIsAddedToCart(true);
  };

  const handleBuyNow = async (shopId) => {
    try {
      const shop = await ShopService.getShopById(shopId);
      const shopCoords = shop.data.coordinates;
      if (shopCoords) {
        navigation.navigate("MapRoute", {
          targetCoords: {
            latitude: shopCoords.lat,
            longitude: shopCoords.lng,
          },
        });
      } else {
        Alert.alert("Shop location not found");
      }
    } catch (error) {
      console.log("error", error);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />
      <Separator height={StatusBar.currentHeight} />
      {renderHeader()}
      {renderFloatingHeader()}

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
      >
        <Animated.View
          style={[
            styles.imageContainer,
            { transform: [{ scale: imageScale }] },
          ]}
        >
          <Image
            source={{
              uri: `${process.env.EXPO_PUBLIC_BACKEND_URL}/uploads/${item.image}`,
            }}
            style={styles.image}
          />
        </Animated.View>

        <View style={styles.detailsContainer}>
          <View style={styles.basicInfo}>
            <View>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.price}>₹{item.price}</Text>
            </View>
          </View>

          <View style={styles.descriptionSection}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>

          <View style={styles.specificationSection}>
            <Text style={styles.sectionTitle}>Specifications</Text>
            <View style={styles.specGrid}>
              <View style={styles.specItem}>
                <Ionicons
                  name="cube-outline"
                  size={24}
                  color={Colors.DEFAULT_GREEN}
                />
                <Text style={styles.specTitle}>Brand</Text>
                <Text style={styles.specValue}>Premium</Text>
              </View>
              <View style={styles.specItem}>
                <Ionicons
                  name="timer-outline"
                  size={24}
                  color={Colors.DEFAULT_GREEN}
                />
                <Text style={styles.specTitle}>Warranty</Text>
                <Text style={styles.specValue}>1 Year</Text>
              </View>
              <View style={styles.specItem}>
                <Ionicons
                  name="star-outline"
                  size={24}
                  color={Colors.DEFAULT_GREEN}
                />
                <Text style={styles.specTitle}>Rating</Text>
                <Text style={styles.specValue}>4.5/5</Text>
              </View>
              <View style={styles.specItem}>
                <Ionicons
                  name="flash-outline"
                  size={24}
                  color={Colors.DEFAULT_GREEN}
                />
                <Text style={styles.specTitle}>Condition</Text>
                <Text style={styles.specValue}>New</Text>
              </View>
            </View>
          </View>
        </View>
      </Animated.ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.cartButton,
            isAddedToCart && styles.cartButtonSuccess
          ]}
          onPress={() => handleAddToCart(item._id)}
          disabled={isAddedToCart}
        >
          <Ionicons
            name={isAddedToCart ? "checkmark-circle" : "cart-outline"}
            size={24}
            color={Colors.DEFAULT_WHITE}
          />
          <Text style={styles.cartButtonText}>
            {isAddedToCart ? "Added to Cart!" : "Add to Cart"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.buyButton}
          onPress={() => handleBuyNow(item.shopId)}
        >
          <Text style={styles.buyButtonText}>Buy Now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.DEFAULT_WHITE,
  },
  header: {
    position: "absolute",
    top: StatusBar.currentHeight,
    left: 0,
    right: 0,
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: Colors.DEFAULT_WHITE,
    zIndex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: Fonts.POPPINS_MEDIUM,
    color: Colors.DEFAULT_BLACK,
  },
  floatingHeader: {
    position: "absolute",
    top: StatusBar.currentHeight,
    left: 0,
    right: 0,
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    zIndex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  favoriteButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  imageContainer: {
    width: width,
    height: width,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  detailsContainer: {
    backgroundColor: Colors.DEFAULT_WHITE,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -30,
    paddingHorizontal: 20,
    paddingTop: 30,
  },
  basicInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  name: {
    fontSize: 24,
    fontFamily: Fonts.POPPINS_SEMI_BOLD,
    color: Colors.DEFAULT_BLACK,
  },
  price: {
    fontSize: 20,
    fontFamily: Fonts.POPPINS_SEMI_BOLD,
    color: Colors.DEFAULT_GREEN,
    marginTop: 5,
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.DEFAULT_WHITE,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: Colors.DEFAULT_GREEN,
  },
  quantityButton: {
    width: 35,
    height: 35,
    justifyContent: "center",
    alignItems: "center",
  },
  quantity: {
    fontSize: 16,
    fontFamily: Fonts.POPPINS_SEMI_BOLD,
    color: Colors.DEFAULT_BLACK,
    marginHorizontal: 10,
  },
  descriptionSection: {
    marginVertical: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: Fonts.POPPINS_SEMI_BOLD,
    color: Colors.DEFAULT_BLACK,
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    fontFamily: Fonts.POPPINS_REGULAR,
    color: Colors.DEFAULT_BLACK,
    lineHeight: 22,
  },
  specificationSection: {
    marginVertical: 20,
  },
  specGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 10,
  },
  specItem: {
    width: "48%",
    backgroundColor: Colors.DEFAULT_WHITE,
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
    alignItems: "center",
    elevation: 2,
  },
  specTitle: {
    fontSize: 12,
    fontFamily: Fonts.POPPINS_MEDIUM,
    color: Colors.DEFAULT_GREY,
    marginTop: 5,
  },
  specValue: {
    fontSize: 14,
    fontFamily: Fonts.POPPINS_SEMI_BOLD,
    color: Colors.DEFAULT_BLACK,
    marginTop: 3,
  },
  bottomBar: {
    flexDirection: "row",
    height: 80,
    backgroundColor: Colors.DEFAULT_WHITE,
    elevation: 10,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  cartButton: {
    flex: 1,
    height: 50,
    backgroundColor: Colors.LIGHT_GREEN,
    borderRadius: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    paddingHorizontal: 10,
  },
  cartButtonSuccess: {
    backgroundColor: Colors.DEFAULT_GREEN,
  },
  cartButtonText: {
    fontSize: 16,
    fontFamily: Fonts.POPPINS_MEDIUM,
    color: Colors.DEFAULT_WHITE,
    marginLeft: 10,
  },
  buyButton: {
    flex: 1,
    height: 50,
    backgroundColor: Colors.DEFAULT_BLACK,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  buyButtonText: {
    fontSize: 16,
    fontFamily: Fonts.POPPINS_MEDIUM,
    color: Colors.DEFAULT_WHITE,
  },
});

export default ItemScreen;
