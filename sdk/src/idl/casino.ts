/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/casino.json`.
 */
export type Casino = {
  "address": "HaqAqZEsWebUbt2E3XGZ5pR4VAPuWGZesKXRXBsUd8Uk",
  "metadata": {
    "name": "casino",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "On-chain casino for Solana: ten provably fair games settled with ORAO VRF"
  },
  "instructions": [
    {
      "name": "acceptAdmin",
      "discriminator": [
        112,
        42,
        45,
        90,
        116,
        181,
        13,
        170
      ],
      "accounts": [
        {
          "name": "newAdmin",
          "signer": true
        },
        {
          "name": "casino",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "claimReferralRewards",
      "discriminator": [
        23,
        112,
        76,
        162,
        157,
        106,
        203,
        246
      ],
      "accounts": [
        {
          "name": "referrer",
          "signer": true
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "referralRewards",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  102,
                  101,
                  114,
                  114,
                  97,
                  108,
                  95,
                  114,
                  101,
                  119,
                  97,
                  114,
                  100,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "referrer"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "destination",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "configureToken",
      "discriminator": [
        237,
        33,
        22,
        68,
        66,
        204,
        255,
        70
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "enabled",
          "type": "bool"
        },
        {
          "name": "minBet",
          "type": "u64"
        },
        {
          "name": "maxBet",
          "type": "u64"
        }
      ]
    },
    {
      "name": "createReferralCode",
      "discriminator": [
        206,
        2,
        37,
        2,
        193,
        190,
        203,
        191
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "referralCode",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  102,
                  101,
                  114,
                  114,
                  97,
                  108,
                  95,
                  99,
                  111,
                  100,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "code"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "code",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "depositLiquidity",
      "discriminator": [
        245,
        99,
        59,
        25,
        151,
        71,
        233,
        249
      ],
      "accounts": [
        {
          "name": "depositor",
          "signer": true
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "depositorTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initReferralRewards",
      "discriminator": [
        73,
        122,
        175,
        167,
        40,
        125,
        6,
        170
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "mint"
        },
        {
          "name": "referralRewards",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  102,
                  101,
                  114,
                  114,
                  97,
                  108,
                  95,
                  114,
                  101,
                  119,
                  97,
                  114,
                  100,
                  115
                ]
              },
              {
                "kind": "arg",
                "path": "referrer"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "referrer",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "initialize",
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "casino",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "casinoParams"
            }
          }
        }
      ]
    },
    {
      "name": "placeBet",
      "discriminator": [
        222,
        62,
        67,
        220,
        63,
        166,
        126,
        33
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "casino",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "bet",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "playerTokenAccount",
          "writable": true
        },
        {
          "name": "referralCode",
          "docs": [
            "Required when the player signed up with a referral code."
          ],
          "optional": true
        },
        {
          "name": "referralRewards",
          "docs": [
            "Required when the player signed up with a referral code."
          ],
          "optional": true
        },
        {
          "name": "vrfNetworkState",
          "writable": true
        },
        {
          "name": "vrfTreasury",
          "writable": true
        },
        {
          "name": "vrfRequest",
          "writable": true
        },
        {
          "name": "vrfProgram",
          "address": "VRFzZoJdhFWL8rkvu87LpKM3RbcVezpMEc6X5GVDr7y"
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "game",
          "type": {
            "defined": {
              "name": "gameBet"
            }
          }
        },
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "count",
          "type": "u8"
        },
        {
          "name": "clientSeed",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "proposeAdmin",
      "discriminator": [
        121,
        214,
        199,
        212,
        87,
        39,
        117,
        234
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newAdmin",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "refundBet",
      "discriminator": [
        209,
        182,
        226,
        96,
        55,
        121,
        83,
        183
      ],
      "accounts": [
        {
          "name": "caller",
          "docs": [
            "Anyone can trigger the refund; funds always go back to the player."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "playerWallet",
          "writable": true
        },
        {
          "name": "bet",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "playerWallet"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "playerTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "playerWallet"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "vrfRequest"
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "setReferralTier",
      "discriminator": [
        56,
        47,
        38,
        12,
        138,
        121,
        151,
        162
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "referralCode",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  102,
                  101,
                  114,
                  114,
                  97,
                  108,
                  95,
                  99,
                  111,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "referral_code.code",
                "account": "referralCode"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "tier",
          "type": "u8"
        }
      ]
    },
    {
      "name": "setVipRank",
      "discriminator": [
        204,
        51,
        59,
        10,
        212,
        1,
        248,
        86
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "arg",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "wallet",
          "type": "pubkey"
        },
        {
          "name": "rank",
          "type": "u8"
        }
      ]
    },
    {
      "name": "settleBet",
      "discriminator": [
        115,
        55,
        234,
        177,
        227,
        4,
        10,
        67
      ],
      "accounts": [
        {
          "name": "caller",
          "docs": [
            "Anyone can settle: the result is fixed by the VRF output."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "playerWallet",
          "writable": true
        },
        {
          "name": "bet",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "playerWallet"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "playerTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "playerWallet"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "vrfRequest"
        },
        {
          "name": "referralRewards",
          "docs": [
            "Required when the bet has a referrer."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "updateConfig",
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "casinoParams"
            }
          }
        }
      ]
    },
    {
      "name": "useReferralCode",
      "discriminator": [
        164,
        145,
        24,
        133,
        89,
        120,
        91,
        128
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "player",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "wallet"
              }
            ]
          }
        },
        {
          "name": "referralCode",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  102,
                  101,
                  114,
                  114,
                  97,
                  108,
                  95,
                  99,
                  111,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "referral_code.code",
                "account": "referralCode"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "withdrawLiquidity",
      "discriminator": [
        149,
        158,
        33,
        185,
        47,
        243,
        253,
        31
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "casino"
          ]
        },
        {
          "name": "casino",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  97,
                  115,
                  105,
                  110,
                  111
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "tokenConfig",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  111,
                  107,
                  101,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "destination",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "bet",
      "discriminator": [
        147,
        23,
        35,
        59,
        15,
        75,
        155,
        32
      ]
    },
    {
      "name": "casino",
      "discriminator": [
        159,
        97,
        152,
        221,
        184,
        65,
        3,
        124
      ]
    },
    {
      "name": "player",
      "discriminator": [
        205,
        222,
        112,
        7,
        165,
        155,
        206,
        218
      ]
    },
    {
      "name": "referralCode",
      "discriminator": [
        227,
        239,
        247,
        224,
        128,
        187,
        44,
        229
      ]
    },
    {
      "name": "referralRewards",
      "discriminator": [
        160,
        0,
        202,
        44,
        122,
        245,
        89,
        169
      ]
    },
    {
      "name": "tokenConfig",
      "discriminator": [
        92,
        73,
        255,
        43,
        107,
        51,
        117,
        101
      ]
    }
  ],
  "events": [
    {
      "name": "betPlaced",
      "discriminator": [
        88,
        88,
        145,
        226,
        126,
        206,
        32,
        0
      ]
    },
    {
      "name": "betRefunded",
      "discriminator": [
        32,
        234,
        173,
        102,
        106,
        4,
        2,
        203
      ]
    },
    {
      "name": "betSettled",
      "discriminator": [
        57,
        145,
        224,
        160,
        62,
        119,
        227,
        206
      ]
    },
    {
      "name": "liquidityChanged",
      "discriminator": [
        132,
        132,
        193,
        214,
        12,
        99,
        40,
        28
      ]
    },
    {
      "name": "referralCodeRegistered",
      "discriminator": [
        102,
        68,
        30,
        237,
        70,
        189,
        141,
        235
      ]
    },
    {
      "name": "referralCodeUsed",
      "discriminator": [
        193,
        134,
        79,
        40,
        72,
        16,
        52,
        54
      ]
    },
    {
      "name": "referralRewardsClaimed",
      "discriminator": [
        178,
        107,
        76,
        169,
        252,
        154,
        45,
        235
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorized",
      "msg": "Only the casino admin can do this"
    },
    {
      "code": 6001,
      "name": "noPendingAdmin",
      "msg": "No admin transfer is pending for this signer"
    },
    {
      "code": 6002,
      "name": "invalidConfig",
      "msg": "A config value is out of its allowed range"
    },
    {
      "code": 6003,
      "name": "paused",
      "msg": "Betting is paused"
    },
    {
      "code": 6004,
      "name": "gameDisabled",
      "msg": "This game is disabled"
    },
    {
      "code": 6005,
      "name": "tokenNotAllowed",
      "msg": "This token is not accepted"
    },
    {
      "code": 6006,
      "name": "betTooSmall",
      "msg": "Bet amount is below the minimum for this token"
    },
    {
      "code": 6007,
      "name": "betTooLarge",
      "msg": "Bet amount is above the maximum for this token"
    },
    {
      "code": 6008,
      "name": "invalidBetCount",
      "msg": "Number of bets must be between 1 and the configured maximum"
    },
    {
      "code": 6009,
      "name": "invalidGameParams",
      "msg": "Game parameters are invalid"
    },
    {
      "code": 6010,
      "name": "exposureTooHigh",
      "msg": "The house cannot cover the potential payout of this bet"
    },
    {
      "code": 6011,
      "name": "insufficientLiquidity",
      "msg": "Not enough free liquidity"
    },
    {
      "code": 6012,
      "name": "randomnessMismatch",
      "msg": "The randomness account does not match this bet"
    },
    {
      "code": 6013,
      "name": "randomnessNotFulfilled",
      "msg": "Randomness has not been fulfilled yet"
    },
    {
      "code": 6014,
      "name": "randomnessAlreadyFulfilled",
      "msg": "Randomness is already fulfilled: settle the bet instead"
    },
    {
      "code": 6015,
      "name": "refundTooEarly",
      "msg": "The refund timeout has not passed yet"
    },
    {
      "code": 6016,
      "name": "invalidReferralCode",
      "msg": "The referral code is empty or malformed"
    },
    {
      "code": 6017,
      "name": "selfReferral",
      "msg": "Players cannot refer themselves"
    },
    {
      "code": 6018,
      "name": "referralAlreadySet",
      "msg": "The player already uses a referral code"
    },
    {
      "code": 6019,
      "name": "missingReferralAccount",
      "msg": "A referral rewards account is required for this player"
    },
    {
      "code": 6020,
      "name": "referralMismatch",
      "msg": "Referral account does not match the player's referrer"
    },
    {
      "code": 6021,
      "name": "nothingToClaim",
      "msg": "Nothing to claim"
    },
    {
      "code": 6022,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    }
  ],
  "types": [
    {
      "name": "bet",
      "docs": [
        "A pending bet waiting for randomness. PDA: `[\"bet\", player]`, so a player",
        "has at most one pending bet (auto-bet packs several rounds into one)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "game",
            "type": {
              "defined": {
                "name": "gameBet"
              }
            }
          },
          {
            "name": "amount",
            "docs": [
              "Stake of each round."
            ],
            "type": "u64"
          },
          {
            "name": "count",
            "docs": [
              "Number of rounds."
            ],
            "type": "u8"
          },
          {
            "name": "fee",
            "docs": [
              "Fee paid on top of the stakes."
            ],
            "type": "u64"
          },
          {
            "name": "escrow",
            "docs": [
              "Everything the player transferred: `amount * count + fee`. Returned on refund."
            ],
            "type": "u64"
          },
          {
            "name": "reserved",
            "docs": [
              "Liquidity reserved in the token config for this bet."
            ],
            "type": "u64"
          },
          {
            "name": "referrer",
            "docs": [
              "Referrer and the rebate they receive when the bet settles."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "referralReward",
            "type": "u64"
          },
          {
            "name": "vrfSeed",
            "docs": [
              "ORAO VRF request seed."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "placedSlot",
            "type": "u64"
          },
          {
            "name": "refundableAtSlot",
            "docs": [
              "First slot at which the bet can be refunded if randomness never arrived."
            ],
            "type": "u64"
          },
          {
            "name": "houseEdgeBps",
            "type": "u16"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "betPlaced",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "game",
            "type": {
              "defined": {
                "name": "gameBet"
              }
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "count",
            "type": "u8"
          },
          {
            "name": "fee",
            "type": "u64"
          },
          {
            "name": "vrfSeed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "slot",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "betRefunded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "game",
            "type": {
              "defined": {
                "name": "gameBet"
              }
            }
          },
          {
            "name": "refunded",
            "type": "u64"
          },
          {
            "name": "vrfSeed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nonce",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "betSettled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "game",
            "type": {
              "defined": {
                "name": "gameBet"
              }
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "count",
            "type": "u8"
          },
          {
            "name": "fee",
            "type": "u64"
          },
          {
            "name": "totalPayout",
            "type": "u64"
          },
          {
            "name": "rounds",
            "type": {
              "vec": {
                "defined": {
                  "name": "roundResult"
                }
              }
            }
          },
          {
            "name": "randomness",
            "type": {
              "array": [
                "u8",
                64
              ]
            }
          },
          {
            "name": "vrfSeed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nonce",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "casino",
      "docs": [
        "Global configuration. PDA: `[\"casino\"]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "pendingAdmin",
            "docs": [
              "Set by the admin to start a two-step admin transfer."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "houseEdgeBps",
            "docs": [
              "House edge of the probability-based games."
            ],
            "type": "u16"
          },
          {
            "name": "betFeeBps",
            "docs": [
              "Fee charged on top of every bet; the house keeps it, minus referral rebates."
            ],
            "type": "u16"
          },
          {
            "name": "maxBetsPerRound",
            "docs": [
              "Largest number of rounds a single bet (auto-bet) may contain."
            ],
            "type": "u8"
          },
          {
            "name": "refundTimeoutSlots",
            "docs": [
              "Slots after which an unfulfilled bet can be refunded."
            ],
            "type": "u64"
          },
          {
            "name": "maxExposureBps",
            "docs": [
              "Max potential payout of one bet as a share of the free liquidity."
            ],
            "type": "u16"
          },
          {
            "name": "vipFeeDiscountBps",
            "docs": [
              "Bet fee discount for each VIP rank (Default, Bronze, Silver, Gold)."
            ],
            "type": {
              "array": [
                "u16",
                4
              ]
            }
          },
          {
            "name": "referralTierRebateBps",
            "docs": [
              "Share of the bet fee credited to the referrer, per referral tier."
            ],
            "type": {
              "array": [
                "u16",
                3
              ]
            }
          },
          {
            "name": "disabledGames",
            "docs": [
              "Bit `n` disables the game with `GameKind` id `n`."
            ],
            "type": "u16"
          },
          {
            "name": "paused",
            "type": "bool"
          },
          {
            "name": "totalBets",
            "docs": [
              "Global bet counter, used to derive unique VRF seeds."
            ],
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "casinoParams",
      "docs": [
        "Parameters the admin can change after initialization."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "houseEdgeBps",
            "type": "u16"
          },
          {
            "name": "betFeeBps",
            "type": "u16"
          },
          {
            "name": "maxBetsPerRound",
            "type": "u8"
          },
          {
            "name": "refundTimeoutSlots",
            "type": "u64"
          },
          {
            "name": "maxExposureBps",
            "type": "u16"
          },
          {
            "name": "vipFeeDiscountBps",
            "type": {
              "array": [
                "u16",
                4
              ]
            }
          },
          {
            "name": "referralTierRebateBps",
            "type": {
              "array": [
                "u16",
                3
              ]
            }
          },
          {
            "name": "disabledGames",
            "type": "u16"
          },
          {
            "name": "paused",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "gameBet",
      "docs": [
        "The bet a player places, with the parameters of its game."
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "coinflip",
            "fields": [
              {
                "name": "side",
                "type": "u8"
              }
            ]
          },
          {
            "name": "dice",
            "fields": [
              {
                "name": "target",
                "type": "u16"
              },
              {
                "name": "over",
                "type": "bool"
              }
            ]
          },
          {
            "name": "limbo",
            "fields": [
              {
                "name": "target",
                "type": "u32"
              }
            ]
          },
          {
            "name": "blastOff",
            "fields": [
              {
                "name": "target",
                "type": "u32"
              }
            ]
          },
          {
            "name": "slide",
            "fields": [
              {
                "name": "target",
                "type": "u32"
              }
            ]
          },
          {
            "name": "rockPaperScissors",
            "fields": [
              {
                "name": "choice",
                "type": "u8"
              }
            ]
          },
          {
            "name": "roulette",
            "fields": [
              {
                "name": "stakes",
                "type": {
                  "array": [
                    "u64",
                    37
                  ]
                }
              }
            ]
          },
          {
            "name": "wheel",
            "fields": [
              {
                "name": "risk",
                "type": "u8"
              }
            ]
          },
          {
            "name": "plinko",
            "fields": [
              {
                "name": "rows",
                "type": "u8"
              },
              {
                "name": "risk",
                "type": "u8"
              }
            ]
          },
          {
            "name": "slots"
          }
        ]
      }
    },
    {
      "name": "liquidityChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "deposit",
            "type": "bool"
          },
          {
            "name": "vaultBalance",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "player",
      "docs": [
        "Per-player state. PDA: `[\"player\", wallet]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "vipRank",
            "docs": [
              "0 = Default, 1 = Bronze, 2 = Silver, 3 = Gold."
            ],
            "type": "u8"
          },
          {
            "name": "referralCode",
            "docs": [
              "Referral code account the player signed up with."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "totalBets",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "referralCode",
      "docs": [
        "A referral code. PDA: `[\"referral_code\", code]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "code",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "tier",
            "type": "u8"
          },
          {
            "name": "referredPlayers",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "referralCodeRegistered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "code",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "referralCodeUsed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "code",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "referrer",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "referralRewards",
      "docs": [
        "Rebates of a referrer in one token. PDA: `[\"referral_rewards\", referrer, mint]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "referrer",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "accrued",
            "type": "u64"
          },
          {
            "name": "claimed",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "referralRewardsClaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "referrer",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "roundResult",
      "docs": [
        "Outcome of a single round.",
        "",
        "`outcome` depends on the game: coin side, dice roll, crash multiplier (bps),",
        "house choice, roulette number, wheel segment, plinko bucket or slots",
        "combination index (`SLOTS_NO_WIN` when nothing hits)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "outcome",
            "type": "u64"
          },
          {
            "name": "payout",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "tokenConfig",
      "docs": [
        "Per-token configuration and accounting. PDA: `[\"token\", mint]`.",
        "",
        "The vault holds `balance = free + locked + referral_owed`, where `locked`",
        "reserves the worst-case payout of every pending bet."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "enabled",
            "type": "bool"
          },
          {
            "name": "minBet",
            "type": "u64"
          },
          {
            "name": "maxBet",
            "type": "u64"
          },
          {
            "name": "locked",
            "docs": [
              "Liquidity reserved for pending bets."
            ],
            "type": "u64"
          },
          {
            "name": "referralOwed",
            "docs": [
              "Referral rebates credited but not yet claimed."
            ],
            "type": "u64"
          },
          {
            "name": "totalWagered",
            "type": "u64"
          },
          {
            "name": "totalPaidOut",
            "type": "u64"
          },
          {
            "name": "totalFees",
            "type": "u64"
          },
          {
            "name": "betsSettled",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
