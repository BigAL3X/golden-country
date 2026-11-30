/*
  Golden Country shared word lists.
  Short, distinct words that are hard to mishear. Used for spoken names (Paperweight),
  seal names and passphrases (Memory Hole). 128 adjectives, 128 places and things,
  16 numbers, 128 creatures. Changing these lists changes every name, so treat them as fixed.
*/
(function () {
  "use strict";
  var GC = (window.GC = window.GC || {});

  var ADJ = ("Amber Ashen Autumn Azure Bitter Bold Brass Bright Broad Bronze Calm Cedar Clear Cobalt Copper Coral " +
    "Crimson Crystal Dappled Distant Dusky Early Ember Evening Faded Fallow Far Feathered Fern Fleet Frosted Gentle " +
    "Gilded Glass Golden Granite Green Grey Hazel Hidden Hollow Honey Indigo Iron Ivory Jade Juniper Kind " +
    "Late Lazy Lemon Linen Little Lone Lunar Marble Meadow Mellow Misty Molten Morning Mossy Muted Narrow " +
    "Noble Northern Oaken Ochre Old Olive Opal Pale Patient Pearl Pine Plain Polar Quiet Rapid Raven " +
    "Restless River Rose Rough Royal Ruby Rugged Russet Rustic Saffron Salt Sandy Scarlet Shaded Sharp Silent " +
    "Silver Slate Slow Smoky Soft Southern Spring Steady Steel Still Stone Storm Summer Sunlit Swift Tall " +
    "Tawny Tidal Timber Tin Twilight Velvet Violet Wandering Warm Western Wild Willow Winter Wise Woven Young").split(" ");

  var NOUN = ("Anchor Anvil Arch Archive Arrow Atlas Basin Bastion Beacon Bell Bridge Brook Cairn Candle Canyon Castle " +
    "Causeway Cellar Chapel Chimney Citadel Cliff Cloak Clock Compass Cottage Courtyard Croft Crossing Crown Dial Dock " +
    "Door Dune Engine Estuary Fen Ferry Field Fjord Forge Fountain Gallery Garden Gate Glade Granary Grove " +
    "Hamlet Harbour Harp Haven Hearth Helm Hill Inn Island Jetty Keel Kettle Key Kiln Ladder Lake " +
    "Lantern Ledger Library Lighthouse Loom Manor Map Market Mast Mill Mirror Moor Needle Orchard Paddock Palace " +
    "Path Pier Pillar Pond Quarry Quay Rampart Reef Ridge Ring Road Sail Satchel Scroll Shelter Shield " +
    "Shore Signal Spire Square Staff Stair Station Steeple Stream Studio Summit Sundial Table Tavern Temple Terrace " +
    "Thicket Tower Trail Tunnel Valley Vault Village Vine Wagon Wall Watch Well Wharf Wheel Window Workshop").split(" ");

  var NUM = "Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen".split(" ");

  var BEAST = ("Badgers Bears Beavers Bees Bison Bitterns Boars Buzzards Camels Cats Choughs Cormorants Cranes Crows Curlews Deer " +
    "Dippers Dolphins Doves Ducks Dunnocks Eagles Eels Egrets Elk Falcons Ferrets Finches Foxes Frogs Fulmars Gannets " +
    "Gazelles Geese Goats Goldfinches Grouse Gulls Hares Harriers Hawks Hedgehogs Herons Herrings Hornets Horses Hounds Ibises " +
    "Jackals Jackdaws Jays Kestrels Kingfishers Kites Koalas Lapwings Larks Lemurs Lions Llamas Lynxes Magpies Mallards Martens " +
    "Martins Merlins Minnows Moles Moose Moths Newts Nightjars Ospreys Otters Owls Oxen Oysters Pandas Partridges Pelicans " +
    "Penguins Pheasants Pigeons Pike Plovers Ponies Puffins Quails Rabbits Rams Ravens Rays Robins Rooks Salmon Sandpipers " +
    "Seals Sheep Shrews Shrikes Skylarks Snipe Sparrows Squirrels Stags Starlings Stoats Storks Swallows Swans Terns Thrushes " +
    "Tigers Toads Trout Turtles Voles Wagtails Warblers Weasels Whales Wildcats Wolverines Wolves Woodcocks Wrens Yaks Zebras").split(" ");

  GC.words = { ADJ: ADJ, NOUN: NOUN, NUM: NUM, BEAST: BEAST };

  // "Amber Lantern, Seven Herons" from the first four bytes of a hash. 25 bits.
  GC.words.name = function (bytes) {
    var bits = (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0;
    var a = ADJ[bits >>> 25];
    var n = NOUN[(bits >>> 18) & 127];
    var c = NUM[(bits >>> 14) & 15];
    var b = BEAST[(bits >>> 7) & 127];
    return { first: a + " " + n, second: c + " " + b, full: a + " " + n + ", " + c + " " + b };
  };
})();
