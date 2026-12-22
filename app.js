const SUPABASE_URL = "https://yvfengoqjopbexkbkupl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_merN2aXhOqso-Y9vC7MJNQ_n_j8STTa";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const statusEl = document.getElementById("status");
const clearBtn = document.getElementById("clearBtn");
const addForm = document.getElementById("addForm");
const categoryInput = document.getElementById("categoryInput");
const nameInput = document.getElementById("nameInput");
const qtyInput = document.getElementById("qtyInput");
const categoryForm = document.getElementById("categoryForm");
const newCategoryInput = document.getElementById("newCategoryInput");
const filterBar = document.getElementById("filterBar");
const listContainer = document.getElementById("listContainer");

let categories = [];
let items = [];
let activeFilter = "الكل";

async function loadCategories() {
  const { data, error } = await db
    .from("restock_categories")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Categories load error:", error);
    return;
  }

  categories = (data || []).map((c) => c.name);
  if (activeFilter !== "الكل" && !categories.includes(activeFilter)) {
    activeFilter = "الكل";
  }
  renderCategorySelect();
  renderFilters();
  renderList();
}

function renderCategorySelect() {
  const previousValue = categoryInput.value;
  categoryInput.innerHTML = "";

  if (categories.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "أضف قسماً أولاً";
    categoryInput.appendChild(opt);
    return;
  }

  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryInput.appendChild(opt);
  });

  if (categories.includes(previousValue)) {
    categoryInput.value = previousValue;
  }
}

function renderFilters() {
  filterBar.innerHTML = "";
  ["الكل", ...categories].forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${activeFilter === cat ? "active" : ""}`;
    btn.textContent = cat;
    btn.onclick = () => {
      activeFilter = cat;
      renderFilters();
      renderList();
    };
    filterBar.appendChild(btn);
  });
}

categoryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = newCategoryInput.value.trim();
  if (!name) return;

  const { error } = await db.from("restock_categories").insert([{ name }]);

  if (error) {
    alert(
      error.code === "23505"
        ? "هذا القسم موجود بالفعل."
        : `فشل إضافة القسم: ${error.message}`,
    );
    console.error(error);
    return;
  }

  newCategoryInput.value = "";
  categoryInput.value = name;
  await loadCategories();
});

async function loadItems() {
  const { data, error } = await db
    .from("restock_items")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    statusEl.textContent = "خطأ في الاتصال";
    statusEl.className = "status";
    console.error(error);
    return;
  }

  items = data || [];
  statusEl.textContent = "متصل ومحدّث";
  statusEl.className = "status online";
  renderList();
}

function renderList() {
  const boughtCount = items.filter((i) => i.is_bought).length;
  clearBtn.textContent = `حذف المشتراة (${boughtCount})`;
  clearBtn.disabled = boughtCount === 0;

  const filtered =
    activeFilter === "الكل"
      ? items
      : items.filter((i) => i.category === activeFilter);

  if (filtered.length === 0) {
    listContainer.innerHTML = `<p class="empty-state">لا توجد نواقص في هذا القسم حالياً.</p>`;
    return;
  }

  const grouped = {};
  filtered.forEach((item) => {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  });

  listContainer.innerHTML = "";

  Object.keys(grouped).forEach((cat) => {
    const section = document.createElement("div");
    section.className = "category-group";

    const title = document.createElement("div");
    title.className = "category-title";
    title.textContent = `${cat} (${grouped[cat].length})`;
    section.appendChild(title);

    grouped[cat]
      .sort((a, b) => Number(a.is_bought) - Number(b.is_bought))
      .forEach((item) => {
        const card = document.createElement("div");
        card.className = `item-card ${item.is_bought ? "bought" : ""}`;

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = item.is_bought;
        checkbox.onchange = () => toggleItem(item.id, checkbox.checked);

        const info = document.createElement("div");
        info.className = "item-info";
        const name = document.createElement("div");
        name.className = "item-name";
        name.textContent = item.name;
        info.appendChild(name);

        card.appendChild(checkbox);
        card.appendChild(info);

        if (item.qty) {
          const qty = document.createElement("span");
          qty.className = "item-qty";
          qty.textContent = item.qty;
          card.appendChild(qty);
        }

        section.appendChild(card);
      });

    listContainer.appendChild(section);
  });
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  const qty = qtyInput.value.trim();
  const category = categoryInput.value;

  if (!name || !category) return;

  const { error } = await db
    .from("restock_items")
    .insert([{ name, qty, category, is_bought: false }]);

  if (error) {
    alert(`فشل الإضافة: ${error.message}`);
    console.error(error);
    return;
  }

  nameInput.value = "";
  qtyInput.value = "";
  await loadItems();
});

async function toggleItem(id, isBought) {
  const { error } = await db
    .from("restock_items")
    .update({ is_bought: isBought })
    .eq("id", id);

  if (error) {
    console.error(error);
    loadItems();
  }
}

clearBtn.addEventListener("click", async () => {
  const boughtCount = items.filter((i) => i.is_bought).length;
  if (boughtCount === 0) return;

  const ok = confirm(
    `هل تريد حذف ${boughtCount} صنف تم شراؤه نهائياً من القائمة وقاعدة البيانات؟`,
  );
  if (!ok) return;

  const { error } = await db
    .from("restock_items")
    .delete()
    .eq("is_bought", true);

  if (error) {
    alert("فشل حذف الأصناف المشتراة.");
    console.error(error);
  }
});

db.channel("restock_live")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "restock_items" },
    () => loadItems(),
  )
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "restock_categories" },
    () => loadCategories(),
  )
  .subscribe();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(console.error);
}

Promise.all([loadCategories(), loadItems()]);
