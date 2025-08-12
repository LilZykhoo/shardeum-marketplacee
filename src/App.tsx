import React, { useEffect, useState } from "react";
import { ethers } from "ethers";

declare global {
  interface Window {
    ethereum?: any;
  }
}

const contractAddress = "0xC5654DDC2a7d34415dcB8005888462E9DF35f9DC";

const contractABI = [
  {
    inputs: [{ internalType: "uint256", name: "_id", type: "uint256" }],
    name: "buyItem",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "string", name: "_name", type: "string" },
      { internalType: "uint256", name: "_price", type: "uint256" },
      { internalType: "uint256", name: "_quantity", type: "uint256" },
    ],
    name: "listItem",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "itemCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    name: "items",
    outputs: [
      { internalType: "uint256", name: "id", type: "uint256" },
      { internalType: "address payable", name: "seller", type: "address" },
      { internalType: "string", name: "name", type: "string" },
      { internalType: "uint256", name: "price", type: "uint256" },
      { internalType: "uint256", name: "quantity", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
];

const NETWORK_PARAMS = {
  chainId: "0x1F90", // 8080 decimal = 0x1F90 hex
  chainName: "Shardeum Unstablenet",
  nativeCurrency: { name: "SHM", symbol: "SHM", decimals: 18 },
  rpcUrls: ["https://api-unstable.shardeum.org"],
  blockExplorerUrls: ["https://explorer-unstable.shardeum.org"],
};

interface Item {
  id: number;
  seller: string;
  name: string;
  price: string;
  quantity: number;
}

const App: React.FC = () => {
  const [account, setAccount] = useState<string | null>(null);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [contract, setContract] = useState<ethers.Contract | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);

  async function connectWallet() {
    try {
      if (!window.ethereum) {
        alert("Please install MetaMask.");
        return;
      }
      // Switch or add network
      await window.ethereum
        .request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: NETWORK_PARAMS.chainId }],
        })
        .catch(async (switchError: any) => {
          if (switchError.code === 4902) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [NETWORK_PARAMS],
            });
          } else {
            throw switchError;
          }
        });

      const prov = new ethers.BrowserProvider(window.ethereum);
      const accounts = await prov.send("eth_requestAccounts", []);
      setAccount(accounts[0]);
      setProvider(prov);

      const signer = await prov.getSigner();
      const contractInstance = new ethers.Contract(
        contractAddress,
        contractABI,
        signer
      );
      setContract(contractInstance);
    } catch (err: any) {
      alert("Connection rejected or failed: " + err.message);
    }
  }

  const loadItems = async () => {
    if (!contract) return;
    setLoading(true);
    try {
      const countBN = await contract.itemCount();
      const count = countBN.toNumber();
      const loaded: Item[] = [];
      for (let i = 1; i <= count; i++) {
        const raw = await contract.items(i);
        loaded.push({
          id: raw.id.toNumber(),
          seller: raw.seller,
          name: raw.name,
          price: ethers.utils.formatEther(raw.price),
          quantity: raw.quantity.toNumber(),
        });
      }
      setItems(loaded.reverse());
    } catch (err) {
      console.error("loadItems error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Predefined stationery items to quickly list/sell
  const preSetItems = [
    { name: "Pen", price: "0.01", quantity: 5 },
    { name: "Notebook", price: "0.03", quantity: 3 },
    { name: "Pencil", price: "0.005", quantity: 10 },
    { name: "Eraser", price: "0.002", quantity: 8 },
    { name: "Marker", price: "0.02", quantity: 4 },
  ];

  const listPredefinedItem = async (item: {
    name: string;
    price: string;
    quantity: number;
  }) => {
    if (!contract) {
      alert("Connect your wallet first");
      return;
    }
    setLoading(true);
    try {
      const priceWei = ethers.parseEther(item.price);
      const tx = await contract.listItem(item.name, priceWei, item.quantity);
      await tx.wait();
      alert(`Item "${item.name}" listed successfully!`);
      loadItems();
    } catch (err: any) {
      alert("Error listing item: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const buyItem = async (id: number, price: string) => {
    if (!contract) {
      alert("Connect your wallet first");
      return;
    }
    setLoading(true);
    try {
      const tx = await contract.buyItem(id, {
        value: ethers.parseEther(price),
      });
      await tx.wait();
      alert("Purchase successful!");
      loadItems();
    } catch (err: any) {
      alert("Error buying item: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (contract) {
      loadItems();
    }
  }, [contract]);

  return (
    <div
      style={{
        maxWidth: 800,
        margin: "20px auto",
        fontFamily: "Arial, sans-serif",
        padding: "0 10px",
      }}
    >
      <h1 style={{ textAlign: "center", color: "#6a1b9a" }}>
        Shardeum Stationery Marketplace
      </h1>
      {!account ? (
        <button
          onClick={connectWallet}
          style={{
            padding: "12px 24px",
            backgroundColor: "#6a1b9a",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
            display: "block",
            margin: "0 auto 30px",
          }}
        >
          Connect Wallet
        </button>
      ) : (
        <p style={{ textAlign: "center", marginBottom: 20 }}>
          Connected: {account.slice(0, 6)}...{account.slice(-4)}
        </p>
      )}

      <h2>Predefined Stationery Items to Sell</h2>
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 30,
          justifyContent: "center",
        }}
      >
        {preSetItems.map((item, i) => (
          <div
            key={i}
            style={{
              border: "1px solid #ccc",
              borderRadius: 10,
              padding: 16,
              width: 140,
              textAlign: "center",
              boxShadow: "0 4px 8px rgba(106,27,154,0.15)",
            }}
          >
            <h3 style={{ margin: "0 0 8px" }}>{item.name}</h3>
            <p style={{ margin: "4px 0" }}>Price: {item.price} SHM</p>
            <p style={{ margin: "4px 0" }}>Qty: {item.quantity}</p>
            <button
              disabled={loading}
              onClick={() => listPredefinedItem(item)}
              style={{
                backgroundColor: "#6a1b9a",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                padding: "8px",
                cursor: loading ? "not-allowed" : "pointer",
                width: "100%",
                fontWeight: "bold",
              }}
            >
              {loading ? "Processing..." : "Sell"}
            </button>
          </div>
        ))}
      </div>

      <h2>Marketplace Items</h2>
      {loading && items.length === 0 && <p>Loading items...</p>}
      {items.length === 0 && !loading && <p>No items found.</p>}

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))",
          gap: 16,
        }}
      >
        {items.map((item) => (
          <li
            key={item.id}
            style={{
              border: "1px solid #ddd",
              borderRadius: 10,
              padding: 16,
              background: "#fafafa",
              boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", color: "#6a1b9a" }}>{item.name}</h3>
            <p>
              Price: <b>{Number(item.price).toFixed(5)}</b> SHM
            </p>
            <p>
              Quantity: <b>{item.quantity}</b>
            </p>
            <p>
              Seller:{" "}
              {item.seller.toLowerCase() === account?.toLowerCase()
                ? "You"
                : shortenAddress(item.seller)}
            </p>

            <button
              disabled={
                loading ||
                item.quantity === 0 ||
                item.seller.toLowerCase() === account?.toLowerCase()
              }
              onClick={() => buyItem(item.id, item.price)}
              style={{
                marginTop: 12,
                padding: "10px",
                width: "100%",
                backgroundColor:
                  loading ||
                  item.quantity === 0 ||
                  item.seller.toLowerCase() === account?.toLowerCase()
                    ? "#ccc"
                    : "#4a148c",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                cursor:
                  loading ||
                  item.quantity === 0 ||
                  item.seller.toLowerCase() === account?.toLowerCase()
                    ? "not-allowed"
                    : "pointer",
                fontWeight: "bold",
              }}
            >
              {item.quantity === 0 ? "Out of Stock" : "Buy"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

function shortenAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default App;
