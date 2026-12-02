// Comprehensive All-India States, Union Territories, Districts & Cities with Coordinates
const INDIAN_LOCATIONS = {
  "Andaman and Nicobar Islands": [
    {
      "name": "Port Blair",
      "lat": 11.6234,
      "lon": 92.7265
    },
    {
      "name": "Havelock Island (Swaraj Dweep)",
      "lat": 11.9761,
      "lon": 92.9876
    },
    {
      "name": "Neil Island (Shaheed Dweep)",
      "lat": 11.8333,
      "lon": 93.05
    }
  ],
  "Andhra Pradesh": [
    {
      "name": "Visakhapatnam",
      "lat": 17.6868,
      "lon": 83.2185
    },
    {
      "name": "Vijayawada",
      "lat": 16.5062,
      "lon": 80.648
    },
    {
      "name": "Guntur",
      "lat": 16.3067,
      "lon": 80.4365
    },
    {
      "name": "Tirupati",
      "lat": 13.6288,
      "lon": 79.4192
    },
    {
      "name": "Kurnool",
      "lat": 15.8281,
      "lon": 78.0373
    },
    {
      "name": "Nellore",
      "lat": 14.4426,
      "lon": 79.9865
    },
    {
      "name": "Rajahmundry",
      "lat": 17.0005,
      "lon": 81.804
    },
    {
      "name": "Kadapa",
      "lat": 14.4673,
      "lon": 78.8242
    },
    {
      "name": "Anantapur",
      "lat": 14.6819,
      "lon": 77.6006
    },
    {
      "name": "Srisailam",
      "lat": 16.0728,
      "lon": 78.8687
    },
    {
      "name": "Kakinada",
      "lat": 16.9891,
      "lon": 82.2475
    },
    {
      "name": "Ongole",
      "lat": 15.5057,
      "lon": 80.0499
    },
    {
      "name": "Eluru",
      "lat": 16.7107,
      "lon": 81.0952
    },
    {
      "name": "Vizianagaram",
      "lat": 18.1067,
      "lon": 83.3956
    },
    {
      "name": "Srikakulam",
      "lat": 18.2949,
      "lon": 83.8938
    },
    {
      "name": "Chittoor",
      "lat": 13.2172,
      "lon": 79.1003
    },
    {
      "name": "Araku Valley",
      "lat": 18.3273,
      "lon": 82.8775
    },
    {
      "name": "Machilipatnam",
      "lat": 16.1875,
      "lon": 81.1389
    }
  ],
  "Arunachal Pradesh": [
    {
      "name": "Itanagar",
      "lat": 27.0844,
      "lon": 93.6053
    },
    {
      "name": "Tawang",
      "lat": 27.5861,
      "lon": 91.8594
    },
    {
      "name": "Ziro",
      "lat": 27.595,
      "lon": 93.834
    },
    {
      "name": "Pasighat",
      "lat": 28.066,
      "lon": 95.3263
    },
    {
      "name": "Bomdila",
      "lat": 27.2645,
      "lon": 92.4159
    },
    {
      "name": "Roing",
      "lat": 28.1419,
      "lon": 95.835
    },
    {
      "name": "Tezu",
      "lat": 27.9167,
      "lon": 96.1667
    },
    {
      "name": "Along (Aalo)",
      "lat": 28.1667,
      "lon": 94.7667
    }
  ],
  "Assam": [
    {
      "name": "Guwahati",
      "lat": 26.1445,
      "lon": 91.7362
    },
    {
      "name": "Silchar",
      "lat": 24.8333,
      "lon": 92.7789
    },
    {
      "name": "Dibrugarh",
      "lat": 27.4728,
      "lon": 94.912
    },
    {
      "name": "Jorhat",
      "lat": 26.7509,
      "lon": 94.2037
    },
    {
      "name": "Tezpur",
      "lat": 26.6528,
      "lon": 92.7926
    },
    {
      "name": "Kaziranga",
      "lat": 26.5775,
      "lon": 93.1711
    },
    {
      "name": "Majuli",
      "lat": 26.95,
      "lon": 94.2167
    },
    {
      "name": "Tinsukia",
      "lat": 27.4922,
      "lon": 95.3468
    },
    {
      "name": "Nagaon",
      "lat": 26.348,
      "lon": 92.6838
    }
  ],
  "Bihar": [
    {
      "name": "Patna",
      "lat": 25.5941,
      "lon": 85.1376
    },
    {
      "name": "Gaya",
      "lat": 24.7914,
      "lon": 85.0002
    },
    {
      "name": "Bodh Gaya",
      "lat": 24.6961,
      "lon": 84.9869
    },
    {
      "name": "Bhagalpur",
      "lat": 25.2425,
      "lon": 86.9842
    },
    {
      "name": "Muzaffarpur",
      "lat": 26.1209,
      "lon": 85.3647
    },
    {
      "name": "Nalanda",
      "lat": 25.1357,
      "lon": 85.4452
    },
    {
      "name": "Rajgir",
      "lat": 25.03,
      "lon": 85.42
    },
    {
      "name": "Darbhanga",
      "lat": 26.1542,
      "lon": 85.8918
    },
    {
      "name": "Purnia",
      "lat": 25.7771,
      "lon": 87.4753
    },
    {
      "name": "Begusarai",
      "lat": 25.4182,
      "lon": 86.1272
    },
    {
      "name": "Sasaram",
      "lat": 24.949,
      "lon": 84.0314
    }
  ],
  "Chandigarh": [
    {
      "name": "Chandigarh",
      "lat": 30.7333,
      "lon": 76.7794
    }
  ],
  "Chhattisgarh": [
    {
      "name": "Raipur",
      "lat": 21.2514,
      "lon": 81.6296
    },
    {
      "name": "Bhilai",
      "lat": 21.1938,
      "lon": 81.3509
    },
    {
      "name": "Bilaspur",
      "lat": 22.0797,
      "lon": 82.1409
    },
    {
      "name": "Jagdalpur",
      "lat": 19.074,
      "lon": 82.027
    },
    {
      "name": "Bastar",
      "lat": 19.3667,
      "lon": 81.95
    },
    {
      "name": "Korba",
      "lat": 22.3595,
      "lon": 82.7501
    },
    {
      "name": "Durg",
      "lat": 21.1904,
      "lon": 81.2849
    },
    {
      "name": "Chitrakote",
      "lat": 19.2072,
      "lon": 81.7002
    }
  ],
  "Dadra and Nagar Haveli and Daman and Diu": [
    {
      "name": "Daman",
      "lat": 20.4283,
      "lon": 72.8397
    },
    {
      "name": "Diu",
      "lat": 20.7144,
      "lon": 70.9874
    },
    {
      "name": "Silvassa",
      "lat": 20.2739,
      "lon": 73.0192
    },
    {
      "name": "Dadra",
      "lat": 20.3204,
      "lon": 72.9718
    }
  ],
  "Delhi (NCT)": [
    {
      "name": "New Delhi",
      "lat": 28.6139,
      "lon": 77.209
    },
    {
      "name": "Old Delhi (Chandni Chowk)",
      "lat": 28.6506,
      "lon": 77.2303
    },
    {
      "name": "South Delhi",
      "lat": 28.5402,
      "lon": 77.2155
    },
    {
      "name": "Dwarka (Delhi)",
      "lat": 28.5921,
      "lon": 77.046
    },
    {
      "name": "Dwarka",
      "lat": 28.5921,
      "lon": 77.046
    },
    {
      "name": "Rohini",
      "lat": 28.7495,
      "lon": 77.0565
    },
    {
      "name": "Saket",
      "lat": 28.5245,
      "lon": 77.2066
    }
  ],
  "Goa": [
    {
      "name": "Panaji",
      "lat": 15.4909,
      "lon": 73.8278
    },
    {
      "name": "Margao",
      "lat": 15.2832,
      "lon": 73.9862
    },
    {
      "name": "Vasco da Gama",
      "lat": 15.3982,
      "lon": 73.8113
    },
    {
      "name": "Calangute",
      "lat": 15.5439,
      "lon": 73.7553
    },
    {
      "name": "Baga",
      "lat": 15.5553,
      "lon": 73.7517
    },
    {
      "name": "Anjuna",
      "lat": 15.5733,
      "lon": 73.741
    },
    {
      "name": "Palolem",
      "lat": 15.01,
      "lon": 74.0232
    },
    {
      "name": "Mapusa",
      "lat": 15.5915,
      "lon": 73.809
    }
  ],
  "Gujarat": [
    {
      "name": "Ahmedabad",
      "lat": 23.0225,
      "lon": 72.5714
    },
    {
      "name": "Surat",
      "lat": 21.1702,
      "lon": 72.8311
    },
    {
      "name": "Vadodara",
      "lat": 22.3072,
      "lon": 73.1812
    },
    {
      "name": "Rajkot",
      "lat": 22.3039,
      "lon": 70.8022
    },
    {
      "name": "Gandhinagar",
      "lat": 23.2156,
      "lon": 72.6369
    },
    {
      "name": "Bhavnagar",
      "lat": 21.7645,
      "lon": 72.1519
    },
    {
      "name": "Dwarka",
      "lat": 22.2442,
      "lon": 68.9685
    },
    {
      "name": "Somnath",
      "lat": 20.888,
      "lon": 70.4012
    },
    {
      "name": "Bhuj",
      "lat": 23.242,
      "lon": 69.6669
    },
    {
      "name": "Rann of Kutch",
      "lat": 23.834,
      "lon": 69.8339
    },
    {
      "name": "Kevadia (Statue of Unity)",
      "lat": 21.838,
      "lon": 73.7191
    },
    {
      "name": "Jamnagar",
      "lat": 22.4707,
      "lon": 70.0577
    },
    {
      "name": "Junagadh",
      "lat": 21.5222,
      "lon": 70.4579
    },
    {
      "name": "Anand",
      "lat": 22.5645,
      "lon": 72.9289
    },
    {
      "name": "Bharuch",
      "lat": 21.7051,
      "lon": 72.9959
    },
    {
      "name": "Porbandar",
      "lat": 21.6417,
      "lon": 69.6293
    }
  ],
  "Haryana": [
    {
      "name": "Gurugram",
      "lat": 28.4595,
      "lon": 77.0266
    },
    {
      "name": "Faridabad",
      "lat": 28.4089,
      "lon": 77.3178
    },
    {
      "name": "Panipat",
      "lat": 29.3909,
      "lon": 76.9635
    },
    {
      "name": "Ambala",
      "lat": 30.3782,
      "lon": 76.7767
    },
    {
      "name": "Kurukshetra",
      "lat": 29.9695,
      "lon": 76.8783
    },
    {
      "name": "Karnal",
      "lat": 29.6857,
      "lon": 76.9905
    },
    {
      "name": "Hisar",
      "lat": 29.1492,
      "lon": 75.7217
    },
    {
      "name": "Rohtak",
      "lat": 28.8955,
      "lon": 76.6066
    },
    {
      "name": "Sonipat",
      "lat": 28.9931,
      "lon": 77.0151
    }
  ],
  "Himachal Pradesh": [
    {
      "name": "Shimla",
      "lat": 31.1048,
      "lon": 77.1734
    },
    {
      "name": "Manali",
      "lat": 32.2432,
      "lon": 77.1892
    },
    {
      "name": "Dharamshala",
      "lat": 32.219,
      "lon": 76.3234
    },
    {
      "name": "Kullu",
      "lat": 31.9579,
      "lon": 77.1095
    },
    {
      "name": "Kasauli",
      "lat": 30.9013,
      "lon": 76.9649
    },
    {
      "name": "Dalhousie",
      "lat": 32.5387,
      "lon": 75.971
    },
    {
      "name": "Spiti Valley",
      "lat": 32.2461,
      "lon": 78.0349
    },
    {
      "name": "Kasol",
      "lat": 32.01,
      "lon": 77.315
    },
    {
      "name": "Kangra",
      "lat": 32.0998,
      "lon": 76.2691
    },
    {
      "name": "Chamba",
      "lat": 32.5534,
      "lon": 76.1258
    },
    {
      "name": "Solan",
      "lat": 30.9045,
      "lon": 77.0967
    },
    {
      "name": "Mandi",
      "lat": 31.7087,
      "lon": 76.9318
    },
    {
      "name": "Palampur",
      "lat": 32.1109,
      "lon": 76.5363
    }
  ],
  "Jammu and Kashmir": [
    {
      "name": "Srinagar",
      "lat": 34.0837,
      "lon": 74.7973
    },
    {
      "name": "Jammu",
      "lat": 32.7266,
      "lon": 74.857
    },
    {
      "name": "Gulmarg",
      "lat": 34.0484,
      "lon": 74.3805
    },
    {
      "name": "Pahalgam",
      "lat": 34.0167,
      "lon": 75.3167
    },
    {
      "name": "Sonamarg",
      "lat": 34.3167,
      "lon": 75.3
    },
    {
      "name": "Patnitop",
      "lat": 33.0833,
      "lon": 75.3333
    },
    {
      "name": "Anantnag",
      "lat": 33.7311,
      "lon": 75.1487
    },
    {
      "name": "Baramulla",
      "lat": 34.209,
      "lon": 74.3429
    },
    {
      "name": "Udhampur",
      "lat": 32.916,
      "lon": 75.1416
    },
    {
      "name": "Kathua",
      "lat": 32.3865,
      "lon": 75.5173
    }
  ],
  "Jharkhand": [
    {
      "name": "Ranchi",
      "lat": 23.3441,
      "lon": 85.3096
    },
    {
      "name": "Jamshedpur",
      "lat": 22.8046,
      "lon": 86.2029
    },
    {
      "name": "Dhanbad",
      "lat": 23.7957,
      "lon": 86.4304
    },
    {
      "name": "Deoghar",
      "lat": 24.4826,
      "lon": 86.7001
    },
    {
      "name": "Bokaro",
      "lat": 23.6693,
      "lon": 86.1511
    },
    {
      "name": "Hazaribagh",
      "lat": 23.9925,
      "lon": 85.3637
    },
    {
      "name": "Giridih",
      "lat": 24.1913,
      "lon": 86.2995
    }
  ],
  "Karnataka": [
    {
      "name": "Bengaluru",
      "lat": 12.9716,
      "lon": 77.5946
    },
    {
      "name": "Mysuru",
      "lat": 12.2958,
      "lon": 76.6394
    },
    {
      "name": "Mangaluru",
      "lat": 12.9141,
      "lon": 74.856
    },
    {
      "name": "Hubballi-Dharwad",
      "lat": 15.3647,
      "lon": 75.124
    },
    {
      "name": "Hampi",
      "lat": 15.335,
      "lon": 76.46
    },
    {
      "name": "Coorg (Madikeri)",
      "lat": 12.4244,
      "lon": 75.7382
    },
    {
      "name": "Gokarna",
      "lat": 14.5479,
      "lon": 74.3188
    },
    {
      "name": "Chikmagalur",
      "lat": 13.3161,
      "lon": 75.772
    },
    {
      "name": "Udupi",
      "lat": 13.3409,
      "lon": 74.7421
    },
    {
      "name": "Belagavi",
      "lat": 15.8497,
      "lon": 74.4977
    },
    {
      "name": "Ballari",
      "lat": 15.1394,
      "lon": 76.9214
    },
    {
      "name": "Davanagere",
      "lat": 14.4644,
      "lon": 75.9218
    },
    {
      "name": "Kalaburagi",
      "lat": 17.3297,
      "lon": 76.8343
    },
    {
      "name": "Shivamogga",
      "lat": 13.9299,
      "lon": 75.5681
    },
    {
      "name": "Tumakuru",
      "lat": 13.3379,
      "lon": 77.1173
    },
    {
      "name": "Hassan",
      "lat": 13.0033,
      "lon": 76.1004
    },
    {
      "name": "Chikkamagaluru",
      "lat": 13.3161,
      "lon": 75.772
    },
    {
      "name": "Bidar",
      "lat": 17.9104,
      "lon": 77.5199
    },
    {
      "name": "Karwar",
      "lat": 14.8185,
      "lon": 74.1416
    }
  ],
  "Kerala": [
    {
      "name": "Thiruvananthapuram",
      "lat": 8.5241,
      "lon": 76.9366
    },
    {
      "name": "Kochi",
      "lat": 9.9312,
      "lon": 76.2673
    },
    {
      "name": "Kozhikode",
      "lat": 11.2588,
      "lon": 75.7804
    },
    {
      "name": "Alappuzha (Alleppey)",
      "lat": 9.4981,
      "lon": 76.3388
    },
    {
      "name": "Munnar",
      "lat": 10.0889,
      "lon": 77.0595
    },
    {
      "name": "Wayanad",
      "lat": 11.6854,
      "lon": 76.132
    },
    {
      "name": "Varkala",
      "lat": 8.7379,
      "lon": 76.7163
    },
    {
      "name": "Thekkady",
      "lat": 9.6031,
      "lon": 77.1615
    },
    {
      "name": "Kovalam",
      "lat": 8.4004,
      "lon": 76.9787
    },
    {
      "name": "Kumarakom",
      "lat": 9.6176,
      "lon": 76.4301
    },
    {
      "name": "Thrissur",
      "lat": 10.5276,
      "lon": 76.2144
    },
    {
      "name": "Kollam",
      "lat": 8.8932,
      "lon": 76.6141
    },
    {
      "name": "Kannur",
      "lat": 11.8745,
      "lon": 75.3704
    },
    {
      "name": "Palakkad",
      "lat": 10.7867,
      "lon": 76.6548
    },
    {
      "name": "Kottayam",
      "lat": 9.5916,
      "lon": 76.5222
    },
    {
      "name": "Kasaragod",
      "lat": 12.4996,
      "lon": 74.9869
    },
    {
      "name": "Malappuram",
      "lat": 11.051,
      "lon": 76.0711
    }
  ],
  "Ladakh": [
    {
      "name": "Leh",
      "lat": 34.1526,
      "lon": 77.5771
    },
    {
      "name": "Kargil",
      "lat": 34.5539,
      "lon": 76.131
    },
    {
      "name": "Nubra Valley (Diskit)",
      "lat": 34.5428,
      "lon": 77.562
    },
    {
      "name": "Pangong Tso",
      "lat": 33.7595,
      "lon": 78.6674
    },
    {
      "name": "Zanskar",
      "lat": 33.4833,
      "lon": 76.8833
    },
    {
      "name": "Diskit",
      "lat": 34.5425,
      "lon": 77.5494
    }
  ],
  "Lakshadweep": [
    {
      "name": "Kavaratti",
      "lat": 10.5669,
      "lon": 72.6417
    },
    {
      "name": "Agatti Island",
      "lat": 10.8568,
      "lon": 72.1945
    },
    {
      "name": "Bangaram Atoll",
      "lat": 10.941,
      "lon": 72.2889
    },
    {
      "name": "Minicoy Island",
      "lat": 8.2828,
      "lon": 73.0504
    }
  ],
  "Madhya Pradesh": [
    {
      "name": "Bhopal",
      "lat": 23.2599,
      "lon": 77.4126
    },
    {
      "name": "Indore",
      "lat": 22.7196,
      "lon": 75.8577
    },
    {
      "name": "Gwalior",
      "lat": 26.2183,
      "lon": 78.1828
    },
    {
      "name": "Jabalpur",
      "lat": 23.1815,
      "lon": 79.9864
    },
    {
      "name": "Ujjain",
      "lat": 23.1765,
      "lon": 75.7885
    },
    {
      "name": "Khajuraho",
      "lat": 24.8318,
      "lon": 79.9199
    },
    {
      "name": "Pachmarhi",
      "lat": 22.4674,
      "lon": 78.4346
    },
    {
      "name": "Orchha",
      "lat": 25.3512,
      "lon": 78.6433
    },
    {
      "name": "Kanha National Park",
      "lat": 22.3345,
      "lon": 80.6115
    },
    {
      "name": "Rewa",
      "lat": 24.5362,
      "lon": 81.3037
    },
    {
      "name": "Sagar",
      "lat": 23.8388,
      "lon": 78.7378
    },
    {
      "name": "Satna",
      "lat": 24.6005,
      "lon": 80.8322
    },
    {
      "name": "Ratlam",
      "lat": 23.3315,
      "lon": 75.0367
    },
    {
      "name": "Dewas",
      "lat": 22.9676,
      "lon": 76.0534
    },
    {
      "name": "Mandu",
      "lat": 22.3645,
      "lon": 75.4024
    }
  ],
  "Maharashtra": [
    {
      "name": "Mumbai",
      "lat": 19.076,
      "lon": 72.8777
    },
    {
      "name": "Pune",
      "lat": 18.5204,
      "lon": 73.8567
    },
    {
      "name": "Nagpur",
      "lat": 21.1458,
      "lon": 79.0882
    },
    {
      "name": "Nashik",
      "lat": 19.9975,
      "lon": 73.7898
    },
    {
      "name": "Aurangabad (Chhatrapati Sambhaji Nagar)",
      "lat": 19.8762,
      "lon": 75.3433
    },
    {
      "name": "Kolhapur",
      "lat": 16.705,
      "lon": 74.2433
    },
    {
      "name": "Lonavala",
      "lat": 18.7557,
      "lon": 73.4091
    },
    {
      "name": "Mahabaleshwar",
      "lat": 17.9237,
      "lon": 73.6586
    },
    {
      "name": "Shirdi",
      "lat": 19.7667,
      "lon": 74.4767
    },
    {
      "name": "Alibaug",
      "lat": 18.6414,
      "lon": 72.8722
    },
    {
      "name": "Ratnagiri",
      "lat": 16.9902,
      "lon": 73.312
    },
    {
      "name": "Thane",
      "lat": 19.2183,
      "lon": 72.9781
    },
    {
      "name": "Navi Mumbai",
      "lat": 19.033,
      "lon": 73.0297
    },
    {
      "name": "Solapur",
      "lat": 17.6599,
      "lon": 75.9064
    },
    {
      "name": "Satara",
      "lat": 17.6805,
      "lon": 74.0183
    },
    {
      "name": "Sangli",
      "lat": 16.8524,
      "lon": 74.5815
    },
    {
      "name": "Jalgaon",
      "lat": 21.0077,
      "lon": 75.5626
    },
    {
      "name": "Amravati",
      "lat": 20.932,
      "lon": 77.7523
    },
    {
      "name": "Nanded",
      "lat": 19.1383,
      "lon": 77.321
    },
    {
      "name": "Panchgani",
      "lat": 17.924,
      "lon": 73.7977
    },
    {
      "name": "Matheran",
      "lat": 18.9866,
      "lon": 73.2679
    }
  ],
  "Manipur": [
    {
      "name": "Imphal",
      "lat": 24.817,
      "lon": 93.9368
    },
    {
      "name": "Loktak Lake",
      "lat": 24.55,
      "lon": 93.8
    },
    {
      "name": "Churachandpur",
      "lat": 24.3333,
      "lon": 93.6667
    },
    {
      "name": "Thoubal",
      "lat": 24.6333,
      "lon": 94.0
    }
  ],
  "Meghalaya": [
    {
      "name": "Shillong",
      "lat": 25.5788,
      "lon": 91.8933
    },
    {
      "name": "Cherrapunji (Sohra)",
      "lat": 25.2702,
      "lon": 91.7323
    },
    {
      "name": "Dawki",
      "lat": 25.1833,
      "lon": 92.0167
    },
    {
      "name": "Mawlynnong",
      "lat": 25.2023,
      "lon": 91.9077
    },
    {
      "name": "Jowai",
      "lat": 25.4509,
      "lon": 92.2089
    }
  ],
  "Mizoram": [
    {
      "name": "Aizawl",
      "lat": 23.7271,
      "lon": 92.7176
    },
    {
      "name": "Lunglei",
      "lat": 22.8833,
      "lon": 92.7333
    },
    {
      "name": "Champhai",
      "lat": 23.4733,
      "lon": 93.3283
    },
    {
      "name": "Kolasib",
      "lat": 24.2246,
      "lon": 92.6789
    }
  ],
  "Nagaland": [
    {
      "name": "Kohima",
      "lat": 25.6751,
      "lon": 94.1086
    },
    {
      "name": "Dimapur",
      "lat": 25.9068,
      "lon": 93.7273
    },
    {
      "name": "Mokokchung",
      "lat": 26.325,
      "lon": 94.5167
    },
    {
      "name": "Dzukou Valley",
      "lat": 25.55,
      "lon": 94.0667
    }
  ],
  "Odisha": [
    {
      "name": "Bhubaneswar",
      "lat": 20.2961,
      "lon": 85.8245
    },
    {
      "name": "Puri",
      "lat": 19.8135,
      "lon": 85.8312
    },
    {
      "name": "Konark",
      "lat": 19.8876,
      "lon": 86.0945
    },
    {
      "name": "Cuttack",
      "lat": 20.4625,
      "lon": 85.883
    },
    {
      "name": "Rourkela",
      "lat": 22.2604,
      "lon": 84.8536
    },
    {
      "name": "Chilika Lake",
      "lat": 19.7164,
      "lon": 85.3213
    },
    {
      "name": "Sambalpur",
      "lat": 21.4669,
      "lon": 83.9812
    },
    {
      "name": "Berhampur",
      "lat": 19.315,
      "lon": 84.7941
    },
    {
      "name": "Balasore",
      "lat": 21.4934,
      "lon": 86.9135
    },
    {
      "name": "Chilika",
      "lat": 19.7179,
      "lon": 85.3206
    }
  ],
  "Puducherry": [
    {
      "name": "Puducherry (Pondicherry)",
      "lat": 11.9416,
      "lon": 79.8083
    },
    {
      "name": "Auroville",
      "lat": 12.007,
      "lon": 79.8106
    },
    {
      "name": "Karaikal",
      "lat": 10.9254,
      "lon": 79.838
    },
    {
      "name": "Mahe",
      "lat": 11.7011,
      "lon": 75.5364
    },
    {
      "name": "Yanam",
      "lat": 16.7333,
      "lon": 82.2167
    }
  ],
  "Punjab": [
    {
      "name": "Amritsar",
      "lat": 31.634,
      "lon": 74.8723
    },
    {
      "name": "Ludhiana",
      "lat": 30.901,
      "lon": 75.8573
    },
    {
      "name": "Jalandhar",
      "lat": 31.326,
      "lon": 75.5762
    },
    {
      "name": "Patiala",
      "lat": 30.3398,
      "lon": 76.3869
    },
    {
      "name": "Bathinda",
      "lat": 30.211,
      "lon": 74.9455
    },
    {
      "name": "Pathankot",
      "lat": 32.2643,
      "lon": 75.6421
    },
    {
      "name": "Mohali",
      "lat": 30.7046,
      "lon": 76.7179
    }
  ],
  "Rajasthan": [
    {
      "name": "Jaipur",
      "lat": 26.9124,
      "lon": 75.7873
    },
    {
      "name": "Udaipur",
      "lat": 24.5854,
      "lon": 73.7125
    },
    {
      "name": "Jodhpur",
      "lat": 26.2389,
      "lon": 73.0243
    },
    {
      "name": "Jaisalmer",
      "lat": 26.9157,
      "lon": 70.9083
    },
    {
      "name": "Pushkar",
      "lat": 26.4897,
      "lon": 74.5511
    },
    {
      "name": "Ajmer",
      "lat": 26.4499,
      "lon": 74.6399
    },
    {
      "name": "Mount Abu",
      "lat": 24.5925,
      "lon": 72.7156
    },
    {
      "name": "Bikaner",
      "lat": 28.0229,
      "lon": 73.3119
    },
    {
      "name": "Ranthambore (Sawai Madhopur)",
      "lat": 25.9928,
      "lon": 76.3644
    },
    {
      "name": "Chittorgarh",
      "lat": 24.8887,
      "lon": 74.6269
    },
    {
      "name": "Kota",
      "lat": 25.2138,
      "lon": 75.8648
    },
    {
      "name": "Alwar",
      "lat": 27.553,
      "lon": 76.6346
    },
    {
      "name": "Sikar",
      "lat": 27.6094,
      "lon": 75.1398
    },
    {
      "name": "Bhilwara",
      "lat": 25.3407,
      "lon": 74.6313
    },
    {
      "name": "Pali",
      "lat": 25.7711,
      "lon": 73.3234
    },
    {
      "name": "Bharatpur",
      "lat": 27.2152,
      "lon": 77.503
    },
    {
      "name": "Ranthambore",
      "lat": 26.0173,
      "lon": 76.5026
    }
  ],
  "Sikkim": [
    {
      "name": "Gangtok",
      "lat": 27.3389,
      "lon": 88.6065
    },
    {
      "name": "Pelling",
      "lat": 27.3167,
      "lon": 88.2333
    },
    {
      "name": "Namchi",
      "lat": 27.1667,
      "lon": 88.35
    },
    {
      "name": "Lachung",
      "lat": 27.6891,
      "lon": 88.743
    },
    {
      "name": "Ravangla",
      "lat": 27.306,
      "lon": 88.3638
    },
    {
      "name": "Zuluk",
      "lat": 27.2517,
      "lon": 88.7847
    }
  ],
  "Tamil Nadu": [
    {
      "name": "Chennai",
      "lat": 13.0827,
      "lon": 80.2707
    },
    {
      "name": "Coimbatore",
      "lat": 11.0168,
      "lon": 76.9558
    },
    {
      "name": "Madurai",
      "lat": 9.9252,
      "lon": 78.1198
    },
    {
      "name": "Tiruchirappalli",
      "lat": 10.7905,
      "lon": 78.7047
    },
    {
      "name": "Salem",
      "lat": 11.6643,
      "lon": 78.146
    },
    {
      "name": "Ooty",
      "lat": 11.4102,
      "lon": 76.695
    },
    {
      "name": "Kodaikanal",
      "lat": 10.2381,
      "lon": 77.4892
    },
    {
      "name": "Kanyakumari",
      "lat": 8.0883,
      "lon": 77.5385
    },
    {
      "name": "Rameswaram",
      "lat": 9.2876,
      "lon": 79.3129
    },
    {
      "name": "Mahabalipuram",
      "lat": 12.6269,
      "lon": 80.1927
    },
    {
      "name": "Thanjavur",
      "lat": 10.787,
      "lon": 79.1378
    },
    {
      "name": "Tirunelveli",
      "lat": 8.7139,
      "lon": 77.7567
    },
    {
      "name": "Erode",
      "lat": 11.341,
      "lon": 77.7172
    },
    {
      "name": "Vellore",
      "lat": 12.9165,
      "lon": 79.1325
    },
    {
      "name": "Thoothukudi",
      "lat": 8.7642,
      "lon": 78.1348
    },
    {
      "name": "Dindigul",
      "lat": 10.3624,
      "lon": 77.9695
    },
    {
      "name": "Pollachi",
      "lat": 10.6609,
      "lon": 77.0048
    },
    {
      "name": "Yercaud",
      "lat": 11.7748,
      "lon": 78.2097
    }
  ],
  "Telangana": [
    {
      "name": "Hyderabad",
      "lat": 17.385,
      "lon": 78.4867
    },
    {
      "name": "Warangal",
      "lat": 17.9689,
      "lon": 79.5941
    },
    {
      "name": "Nizamabad",
      "lat": 18.6725,
      "lon": 78.0941
    },
    {
      "name": "Karimnagar",
      "lat": 18.4386,
      "lon": 79.1288
    },
    {
      "name": "Khammam",
      "lat": 17.2473,
      "lon": 80.1514
    },
    {
      "name": "Nalgonda",
      "lat": 17.0575,
      "lon": 79.269
    },
    {
      "name": "Mahabubnagar",
      "lat": 16.7488,
      "lon": 78.0035
    }
  ],
  "Tripura": [
    {
      "name": "Agartala",
      "lat": 23.8315,
      "lon": 91.2868
    },
    {
      "name": "Udaipur (Tripura)",
      "lat": 23.5333,
      "lon": 91.4833
    },
    {
      "name": "Unakoti",
      "lat": 24.3167,
      "lon": 92.0167
    },
    {
      "name": "Dharmanagar",
      "lat": 24.3746,
      "lon": 92.1695
    },
    {
      "name": "Kailashahar",
      "lat": 24.3318,
      "lon": 92.008
    }
  ],
  "Uttar Pradesh": [
    {
      "name": "Lucknow",
      "lat": 26.8467,
      "lon": 80.9462
    },
    {
      "name": "Kanpur",
      "lat": 26.4499,
      "lon": 80.3319
    },
    {
      "name": "Varanasi",
      "lat": 25.3176,
      "lon": 82.9739
    },
    {
      "name": "Agra",
      "lat": 27.1767,
      "lon": 78.0081
    },
    {
      "name": "Prayagraj (Allahabad)",
      "lat": 25.4358,
      "lon": 81.8463
    },
    {
      "name": "Noida",
      "lat": 28.5355,
      "lon": 77.391
    },
    {
      "name": "Mathura-Vrindavan",
      "lat": 27.4924,
      "lon": 77.6737
    },
    {
      "name": "Ayodhya",
      "lat": 26.7922,
      "lon": 82.1998
    },
    {
      "name": "Meerut",
      "lat": 28.9845,
      "lon": 77.7064
    },
    {
      "name": "Jhansi",
      "lat": 25.4484,
      "lon": 78.5685
    },
    {
      "name": "Ghaziabad",
      "lat": 28.6692,
      "lon": 77.4538
    },
    {
      "name": "Bareilly",
      "lat": 28.367,
      "lon": 79.4304
    },
    {
      "name": "Aligarh",
      "lat": 27.8974,
      "lon": 78.088
    },
    {
      "name": "Moradabad",
      "lat": 28.8386,
      "lon": 78.7733
    },
    {
      "name": "Gorakhpur",
      "lat": 26.7606,
      "lon": 83.3732
    },
    {
      "name": "Sarnath",
      "lat": 25.3762,
      "lon": 83.0227
    }
  ],
  "Uttarakhand": [
    {
      "name": "Dehradun",
      "lat": 30.3165,
      "lon": 78.0322
    },
    {
      "name": "Rishikesh",
      "lat": 30.0869,
      "lon": 78.2676
    },
    {
      "name": "Haridwar",
      "lat": 29.9457,
      "lon": 78.1642
    },
    {
      "name": "Nainital",
      "lat": 29.3919,
      "lon": 79.4542
    },
    {
      "name": "Mussoorie",
      "lat": 30.4598,
      "lon": 78.0644
    },
    {
      "name": "Jim Corbett",
      "lat": 29.53,
      "lon": 78.7747
    },
    {
      "name": "Auli",
      "lat": 30.5284,
      "lon": 79.567
    },
    {
      "name": "Badrinath",
      "lat": 30.7433,
      "lon": 79.4938
    },
    {
      "name": "Kedarnath",
      "lat": 30.7352,
      "lon": 79.0669
    },
    {
      "name": "Haldwani",
      "lat": 29.2183,
      "lon": 79.513
    },
    {
      "name": "Roorkee",
      "lat": 29.8543,
      "lon": 77.888
    },
    {
      "name": "Rudrapur",
      "lat": 28.9875,
      "lon": 79.4141
    },
    {
      "name": "Almora",
      "lat": 29.5892,
      "lon": 79.6467
    },
    {
      "name": "Pithoragarh",
      "lat": 29.5829,
      "lon": 80.2182
    },
    {
      "name": "Ranikhet",
      "lat": 29.6434,
      "lon": 79.4322
    }
  ],
  "West Bengal": [
    {
      "name": "Kolkata",
      "lat": 22.5726,
      "lon": 88.3639
    },
    {
      "name": "Darjeeling",
      "lat": 27.041,
      "lon": 88.2663
    },
    {
      "name": "Siliguri",
      "lat": 26.7271,
      "lon": 88.3953
    },
    {
      "name": "Asansol",
      "lat": 23.6739,
      "lon": 86.9524
    },
    {
      "name": "Durgapur",
      "lat": 23.5204,
      "lon": 87.3119
    },
    {
      "name": "Sundarbans",
      "lat": 21.9497,
      "lon": 89.1833
    },
    {
      "name": "Digha",
      "lat": 21.6266,
      "lon": 87.5074
    },
    {
      "name": "Kalimpong",
      "lat": 27.0667,
      "lon": 88.4667
    },
    {
      "name": "Howrah",
      "lat": 22.5958,
      "lon": 88.2636
    },
    {
      "name": "Santiniketan",
      "lat": 23.678,
      "lon": 87.685
    },
    {
      "name": "Mandarmani",
      "lat": 21.6626,
      "lon": 87.7037
    },
    {
      "name": "Cooch Behar",
      "lat": 26.3452,
      "lon": 89.4482
    }
  ]
};
