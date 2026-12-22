// ==================== عرض المنتجات ====================
async function renderInventoryTable() {
    const products = await getAllProducts();
    const tbody = document.getElementById('inventoryTableBody');
    if(!tbody) return;
    
    if(products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="11" class="text-center text-muted py-5">🎯 لا توجد منتجات في المخزن</td></tr>';
        return;
    }
    
    let html = '';
    for(let i = 0; i < products.length; i++) {
        const p = products[i];
        const profit = p.price - p.cost;
        let profitPercent = 0;
        if(p.cost > 0) profitPercent = ((profit / p.cost) * 100).toFixed(1);
        const stockClass = (p.stock || 0) < (p.minStock || 10) ? 'text-danger fw-bold pulse-animation' : '';
        
        html += '<tr class="scale-hover">';
        html += '<td class="text-center fw-bold">' + (i + 1) + '</td>';
        html += '<td><strong class="gradient-text">' + p.name + '</strong></td>';
        html += '<td><small class="text-muted fw-bold">' + (p.barcode || '-') + '</small></td>';
        html += '<td><span class="badge bg-dark text-warning">' + (p.category || '-') + '</span></td>';
        html += '<td class="' + stockClass + '">' + (p.stock || 0) + '</td>';
        html += '<td class="fw-bold text-warning">' + formatCurrency(p.price) + '</td>';
        html += '<td>' + formatCurrency(p.cost) + '</td>';
        html += '<td class="text-success small fw-bold">' + formatCurrency(profit) + ' (' + profitPercent + '%)</td>';
        html += '<td><span class="badge bg-dark">' + (p.branch || 'الرئيسي') + '</span></td>';
        html += '<td><div class="action-buttons">';
        html += '<button class="btn btn-sm btn-warning rotate-hover" onclick="editProduct(' + p.id + ')" title="تعديل"><i class="fas fa-edit"></i></button>';
        html += '<button class="btn btn-sm btn-danger shake" onclick="deleteProduct(' + p.id + ')" title="حذف"><i class="fas fa-trash"></i></button>';
        html += '<button class="btn btn-sm btn-info text-white glitch" onclick="addStock(' + p.id + ')" title="توريد"><i class="fas fa-plus"></i> توريد</button>';
        html += '</div></td>';
        html += '</tr>';
    }
    tbody.innerHTML = html;
}

// ==================== إضافة/تعديل منتج ====================
function showAddProductModal() {
    document.getElementById('productModalLabel').innerText = '✨ إضافة منتج جديد';
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    new bootstrap.Modal(document.getElementById('productModal')).show();
}

async function saveProduct() {
    const id = document.getElementById('productId').value;
    const product = {
        name: document.getElementById('productName').value,
        barcode: document.getElementById('productBarcode').value,
        stock: parseInt(document.getElementById('productStock').value) || 0,
        price: parseFloat(document.getElementById('productPrice').value),
        cost: parseFloat(document.getElementById('productCost').value),
        unit: document.getElementById('productUnit').value,
        category: document.getElementById('productCategory').value,
        branch: document.getElementById('productBranch').value,
        minStock: parseInt(document.getElementById('productMinStock').value) || 10
    };
    
    if(!validateProduct(product)) return;
    
    if(id) {
        const ok = await updateProductById(id, product);
        if(!ok) { showNotification('حصل خطأ أثناء تحديث المنتج ❌ (تأكد من تسجيل الدخول)', 'error'); return; }
        showNotification('تم تحديث المنتج بنجاح ✅', 'success');
    } else {
        const created = await addProduct(product);
        if(!created) { showNotification('حصل خطأ أثناء إضافة المنتج ❌ (تأكد من تسجيل الدخول)', 'error'); return; }
        showNotification('تم إضافة المنتج بنجاح 🎉', 'success');
        showConfetti();
    }
    bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
    if(typeof filterProducts === 'function') filterProducts(); else renderInventoryTable();
    if(typeof loadFilterSelects === 'function') loadFilterSelects();
}

async function editProduct(id) {
    const products = await getAllProducts();
    const product = products.find(p => p.id == id);
    if(product) {
        document.getElementById('productModalLabel').innerText = '🔧 تعديل منتج';
        document.getElementById('productId').value = product.id;
        document.getElementById('productName').value = product.name;
        document.getElementById('productBarcode').value = product.barcode || '';
        document.getElementById('productStock').value = product.stock || 0;
        document.getElementById('productPrice').value = product.price;
        document.getElementById('productCost').value = product.cost;
        document.getElementById('productUnit').value = product.unit || 'قطعة';
        document.getElementById('productBranch').value = product.branch || 'الفرع الرئيسي';
        document.getElementById('productMinStock').value = product.minStock || 10;
        new bootstrap.Modal(document.getElementById('productModal')).show();
    }
}

async function deleteProduct(id) {
    if(confirm('⚠️ هل أنت متأكد من حذف هذا المنتج نهائياً؟')) {
        await deleteProductById(id);
        showNotification('تم حذف المنتج بنجاح 🗑️', 'success');
        if(typeof filterProducts === 'function') filterProducts();
        if(typeof loadTransferSelects === 'function') loadTransferSelects();
    }
}

// ==================== توريد منتج ====================
async function addStock(id) {
    const products = await getAllProducts();
    const product = products.find(p => p.id == id);
    if(product) {
        const quantity = prompt('📦 أدخل كمية التوريد للمنتج: ' + product.name, "0");
        if(quantity && !isNaN(quantity) && parseInt(quantity) > 0) {
            product.stock = (product.stock || 0) + parseInt(quantity);
            await updateProductById(id, product);
            showNotification('تم توريد ' + quantity + ' قطعة من ' + product.name + ' 🎉', 'success');
            showConfetti();
            if(typeof filterProducts === 'function') filterProducts(); else renderInventoryTable();
        }
    }
}

// ==================== تصدير المخزون ====================
async function exportInventory() {
    const products = await getAllProducts();
    let exportData = [];
    for(let i = 0; i < products.length; i++) {
        const p = products[i];
        exportData.push({
            'الاسم': p.name,
            'الباركود': p.barcode,
            'الكمية': p.stock,
            'سعر البيع': p.price,
            'سعر الشراء': p.cost,
            'الربح المتوقع': p.price - p.cost,
            'الفرع': p.branch
        });
    }
    exportToExcel(exportData, 'المخزون');
}

// ==================== جرد شامل للمخزن (Excel) ====================
// ملف Excel فيه شيتين: "جرد المخزن" (كل صنف بكل تفاصيله + عمودين فاضيين للجرد الفعلي والفرق)
// و"ملخص" (إجماليات عامة + حسب النوع + حسب المخزن). بيطلّع المخزن كله مهما كانت الفلاتر المتطبقة.
function buildInventoryWorkbook(products, meta) {
    meta = meta || {};
    const money = '#,##0.00';
    const stockStatus = p => (p.stock || 0) <= 0 ? 'نفذ' : ((p.stock || 0) < (p.minStock || 10) ? 'ناقص' : 'متوفر');

    // ترتيب: النوع ثم الاسم - أسهل في الجرد الفعلي على الرفوف
    const sorted = products.slice().sort((a, b) =>
        String(a.category || 'ي').localeCompare(String(b.category || 'ي'), 'ar') ||
        String(a.name || '').localeCompare(String(b.name || ''), 'ar'));

    const headers = ['م', 'كود الصنف', 'اسم الصنف', 'النوع', 'الباركود', 'الوحدة', 'المخزن / الفرع',
        'الكمية الحالية', 'الحد الأدنى', 'الحالة', 'سعر الشراء', 'سعر البيع', 'ربح الوحدة', 'هامش الربح %',
        'إجمالي التكلفة', 'إجمالي سعر البيع', 'الربح المتوقع', 'الكمية الفعلية (جرد)', 'الفرق'];
    const rows = [headers];
    sorted.forEach((p, i) => {
        const r = i + 2; // رقم الصف في الشيت (الصف 1 للعناوين)
        const stock = p.stock || 0, price = Number(p.price) || 0, cost = Number(p.cost) || 0;
        rows.push([
            i + 1, p.id, p.name || '', p.category || '', p.barcode ? String(p.barcode) : '', p.unit || '', p.branch || '',
            stock, p.minStock || 10, stockStatus(p), cost, price, price - cost,
            price > 0 ? (price - cost) / price : 0,
            stock * cost, stock * price, stock * (price - cost),
            '', { f: 'IF(R' + r + '="","",R' + r + '-H' + r + ')' }
        ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [5, 10, 30, 16, 18, 10, 16, 12, 11, 10, 12, 12, 12, 12, 15, 16, 15, 16, 10].map(w => ({ wch: w }));
    ws['!autofilter'] = { ref: 'A1:S' + rows.length };
    for(let r = 2; r <= rows.length; r++) {
        ['K', 'L', 'M', 'O', 'P', 'Q'].forEach(c => { if(ws[c + r]) ws[c + r].z = money; });
        if(ws['N' + r]) ws['N' + r].z = '0.0%';
        if(ws['E' + r]) ws['E' + r].t = 's'; // الباركود نص دايمًا (عشان الأصفار اللي في الأول ماتروحش)
    }

    // ---------- الملخص ----------
    const sum = list => ({
        items: list.length,
        qty: list.reduce((s, p) => s + (p.stock || 0), 0),
        cost: list.reduce((s, p) => s + (p.stock || 0) * (Number(p.cost) || 0), 0),
        sale: list.reduce((s, p) => s + (p.stock || 0) * (Number(p.price) || 0), 0)
    });
    const total = sum(products);
    const summary = [
        ['جرد المخزن' + (meta.storeName ? ' - ' + meta.storeName : '')],
        ['تاريخ الجرد', meta.dateText || ''],
        [],
        ['عدد الأصناف', total.items],
        ['إجمالي الكمية', total.qty],
        ['إجمالي التكلفة', total.cost],
        ['إجمالي سعر البيع', total.sale],
        ['الربح المتوقع', total.sale - total.cost],
        ['أصناف ناقصة (أقل من الحد الأدنى)', products.filter(p => stockStatus(p) === 'ناقص').length],
        ['أصناف نفذت (الكمية صفر)', products.filter(p => stockStatus(p) === 'نفذ').length],
        []
    ];
    const groupBlock = (title, keyFn, emptyLabel) => {
        summary.push([title]);
        summary.push([title.replace('حسب ', ''), 'عدد الأصناف', 'الكمية', 'إجمالي التكلفة', 'إجمالي سعر البيع', 'الربح المتوقع']);
        const groups = {};
        products.forEach(p => { const k = keyFn(p) || emptyLabel; (groups[k] = groups[k] || []).push(p); });
        Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ar')).forEach(k => {
            const t = sum(groups[k]);
            summary.push([k, t.items, t.qty, t.cost, t.sale, t.sale - t.cost]);
        });
        summary.push([]);
    };
    groupBlock('حسب النوع', p => p.category, 'بدون نوع');
    groupBlock('حسب المخزن', p => p.branch, 'بدون مخزن');

    const ws2 = XLSX.utils.aoa_to_sheet(summary);
    ws2['!cols'] = [34, 16, 14, 16, 18, 16].map(w => ({ wch: w }));
    Object.keys(ws2).forEach(addr => {
        if(addr[0] === '!') return;
        const m = addr.match(/^([A-Z]+)(\d+)$/);
        if(!m || typeof ws2[addr].v !== 'number') return;
        const row = parseInt(m[2]);
        const isMoneyCell = (row >= 6 && row <= 8) || (m[1] >= 'D' && row > 11);
        if(isMoneyCell) ws2[addr].z = money;
    });

    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] }; // اتجاه الشيت من اليمين لليسار
    XLSX.utils.book_append_sheet(wb, ws, 'جرد المخزن');
    XLSX.utils.book_append_sheet(wb, ws2, 'ملخص');
    return wb;
}

async function exportFullInventory() {
    if(typeof XLSX === 'undefined') {
        showNotification('مكتبة Excel لم تُحمَّل - تأكد من الإنترنت وحدّث الصفحة ❌', 'error');
        return;
    }
    const products = await getAllProducts();
    if(!products || products.length === 0) {
        showNotification('لا توجد أصناف للجرد', 'error');
        return;
    }
    const now = new Date();
    const ymd = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    let storeName = '';
    try { storeName = (getCurrentSession() || {}).storeName || ''; } catch(e) {}
    const wb = buildInventoryWorkbook(products, { storeName: storeName, dateText: now.toLocaleString('ar-EG') });
    XLSX.writeFile(wb, 'جرد-المخزن-' + ymd + '.xlsx');
    showNotification('تم تصدير جرد المخزن (' + products.length + ' صنف) 📊', 'success');
}

// ==================== ملحوظة ====================
// تهيئة تحميل المنتجات بتحصل من inventory.html (عبر filterProducts) عشان
// الفلاتر تتطبق من أول تحميل للصفحة
