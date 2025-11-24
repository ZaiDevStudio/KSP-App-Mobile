/* script.js */

// --- DATABASE & HELPER FUNCTIONS ---

// Load Data
function getData(key) {
    return JSON.parse(localStorage.getItem(key)) || [];
}

// Save Data
function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

// Format Rupiah
const formatRupiah = (number) => {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0
    }).format(number);
};

// Generate ID
const generateId = () => Date.now().toString();

// SweetAlert (Custom Alert)
function showAlert(title, text, icon) {
    // Menggunakan Swal jika ada, jika tidak pakai alert biasa
    if(typeof Swal !== 'undefined') {
        Swal.fire({ title, text, icon, confirmButtonColor: '#198754' });
    } else {
        alert(`${title}: ${text}`);
    }
}

// --- NASABAH FUNCTIONS ---

function tambahNasabah() {
    const nama = document.getElementById('nama').value;
    const usaha = document.getElementById('usaha').value;
    const alamat = document.getElementById('alamat').value;
    const hp = document.getElementById('hp').value;
    const fotoInput = document.getElementById('foto');
    
    if(!nama || !hp) return showAlert('Gagal', 'Nama dan No HP wajib diisi', 'error');

    let fotoData = "";
    if (fotoInput.files && fotoInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            fotoData = e.target.result;
            simpanDataNasabah(nama, usaha, alamat, hp, fotoData);
        };
        reader.readAsDataURL(fotoInput.files[0]);
    } else {
        simpanDataNasabah(nama, usaha, alamat, hp, "");
    }
}

function simpanDataNasabah(nama, usaha, alamat, hp, foto) {
    let nasabah = getData('nasabah');
    nasabah.push({ id: generateId(), nama, usaha, alamat, hp, foto });
    saveData('nasabah', nasabah);
    showAlert('Sukses', 'Nasabah berhasil ditambahkan', 'success');
    document.getElementById('form-nasabah').reset();
}

function renderNasabah() {
    const container = document.getElementById('list-nasabah');
    if(!container) return;
    
    const nasabah = getData('nasabah');
    const search = document.getElementById('search-nasabah').value.toLowerCase();
    
    container.innerHTML = '';
    nasabah.filter(n => n.nama.toLowerCase().includes(search)).forEach((n, index) => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${index + 1}. ${n.nama}</h3>
            <p><i class="fas fa-briefcase"></i> ${n.usaha}</p>
            <p><i class="fas fa-map-marker-alt"></i> ${n.alamat}</p>
            <p><i class="fas fa-phone"></i> ${n.hp}</p>
            <div class="card-actions">
                <a href="https://wa.me/${n.hp.replace(/^0/,'62')}" target="_blank" class="btn-wa"><i class="fab fa-whatsapp"></i> Hubungi</a>
                ${n.foto ? `<button class="btn-primary" onclick="lihatFoto('${n.foto}')">Lihat Foto</button>` : ''}
                <button class="btn-danger" onclick="hapusNasabah('${n.id}')"><i class="fas fa-trash"></i> Hapus</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function lihatFoto(src) {
    if(typeof Swal !== 'undefined') {
        Swal.fire({ imageUrl: src, imageAlt: 'Foto Nasabah' });
    } else {
        window.open(src);
    }
}

function hapusNasabah(id) {
    if(confirm('Hapus nasabah ini? Semua data pinjaman & saldo akan hilang!')) {
        let nasabah = getData('nasabah').filter(n => n.id !== id);
        saveData('nasabah', nasabah);
        
        // Cascade Delete (Hapus Pinjaman Terkait)
        let pinjaman = getData('pinjaman').filter(p => p.nasabahId !== id);
        saveData('pinjaman', pinjaman);
        
        // Hapus Bukti
        let bukti = getData('bukti').filter(b => b.nasabahId !== id);
        saveData('bukti', bukti);

        renderNasabah();
    }
}

// --- PINJAMAN FUNCTIONS ---

function initTambahPinjaman() {
    const select = document.getElementById('nasabah-select');
    if(!select) return;
    
    const nasabah = getData('nasabah');
    nasabah.forEach(n => {
        const opt = document.createElement('option');
        opt.value = n.id;
        opt.text = n.nama;
        select.appendChild(opt);
    });

    // Auto Calculate Events
    ['pokok', 'jasa_persen', 'admin_persen', 'tabungan_persen', 'jumlah_angsuran'].forEach(id => {
        document.getElementById(id).addEventListener('input', hitungPinjaman);
    });
}

function hitungPinjaman() {
    const pokok = parseFloat(document.getElementById('pokok').value) || 0;
    const jasaPersen = parseFloat(document.getElementById('jasa_persen').value) || 0;
    const adminPersen = parseFloat(document.getElementById('admin_persen').value) || 0;
    const tabunganPersen = parseFloat(document.getElementById('tabungan_persen').value) || 0;
    const jmlAngsuran = parseFloat(document.getElementById('jumlah_angsuran').value) || 1;

    const jasaNominal = pokok * (jasaPersen / 100);
    const adminNominal = pokok * (adminPersen / 100);
    const tabunganNominal = pokok * (tabunganPersen / 100);
    
    const jumlahDibayar = pokok + jasaNominal;
    const nominalCicilan = jumlahDibayar / jmlAngsuran;
    const uangDiterima = pokok - adminNominal - tabunganNominal;

    document.getElementById('jasa_nominal').value = formatRupiah(jasaNominal);
    document.getElementById('jumlah_dibayar').value = formatRupiah(jumlahDibayar);
    document.getElementById('nominal_cicilan').value = formatRupiah(nominalCicilan);
    document.getElementById('tabungan_nominal').value = formatRupiah(tabunganNominal);
    document.getElementById('admin_nominal').value = formatRupiah(adminNominal);
    document.getElementById('uang_diterima').value = formatRupiah(uangDiterima);
}

function simpanPinjaman() {
    const nasabahId = document.getElementById('nasabah-select').value;
    const tanggal = document.getElementById('tanggal').value;
    const pokok = parseFloat(document.getElementById('pokok').value);
    
    // Ambil nilai hasil hitung (re-calculate to be safe)
    const jasaPersen = parseFloat(document.getElementById('jasa_persen').value) || 0;
    const tabunganPersen = parseFloat(document.getElementById('tabungan_persen').value) || 0;
    const jmlAngsuran = parseFloat(document.getElementById('jumlah_angsuran').value);
    const periode = document.getElementById('periode').value;

    if(!nasabahId || !pokok) return showAlert('Error', 'Data belum lengkap', 'error');

    const totalBayar = pokok + (pokok * (jasaPersen/100));
    const tabunganAwal = pokok * (tabunganPersen/100);

    const pinjamanBaru = {
        id: generateId(),
        nasabahId,
        tanggal,
        pokok,
        totalBayar,
        sisaBayar: totalBayar,
        jmlAngsuran,
        sisaAngsuran: jmlAngsuran,
        nominalCicilan: totalBayar / jmlAngsuran,
        periode,
        tabungan: tabunganAwal,
        lunas: false
    };

    let pinjaman = getData('pinjaman');
    pinjaman.push(pinjamanBaru);
    saveData('pinjaman', pinjaman);
    
    showAlert('Sukses', 'Pinjaman berhasil dicairkan!', 'success');
    window.location.href = 'pinjaman.html';
}

function renderPinjaman() {
    const container = document.getElementById('list-pinjaman');
    if(!container) return;

    const pinjaman = getData('pinjaman');
    const nasabah = getData('nasabah');
    const search = document.getElementById('search-pinjaman').value.toLowerCase();

    container.innerHTML = '';
    
    pinjaman.forEach(p => {
        const n = nasabah.find(x => x.id === p.nasabahId);
        if(!n || !n.nama.toLowerCase().includes(search)) return;

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${n.nama}</h3>
            <p>Tgl: ${p.tanggal}</p>
            <p>Pokok: ${formatRupiah(p.pokok)}</p>
            <p>Total Hutang: ${formatRupiah(p.totalBayar)}</p>
            <hr style="margin:5px 0; border:0; border-top:1px dashed #ccc;">
            <p class="text-gold"><strong>Sisa Saldo: ${formatRupiah(p.sisaBayar)}</strong></p>
            <p>Sisa Angsuran: ${p.sisaAngsuran}x (${p.periode})</p>
            <div class="card-actions">
                ${p.sisaBayar <= 0 ? '<span class="btn-wa">LUNAS</span> <button class="btn-danger" onclick="hapusPinjaman(\''+p.id+'\')">Hapus</button>' : ''}
                <a href="bukti.html?pid=${p.id}" class="btn-primary" style="text-decoration:none; color:white; font-size:0.8rem;">Lihat History</a>
            </div>
        `;
        container.appendChild(card);
    });
}

// --- PEMBAYARAN FUNCTIONS ---

function initPembayaran() {
    const select = document.getElementById('bayar-nasabah');
    if(!select) return;

    const pinjaman = getData('pinjaman').filter(p => !p.lunas && p.sisaBayar > 0);
    const nasabah = getData('nasabah');

    pinjaman.forEach(p => {
        const n = nasabah.find(x => x.id === p.nasabahId);
        if(n) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.text = `${n.nama} - Sisa: ${formatRupiah(p.sisaBayar)}`;
            select.appendChild(opt);
        }
    });

    select.addEventListener('change', function() {
        const pId = this.value;
        const p = pinjaman.find(x => x.id === pId);
        if(p) {
            document.getElementById('bayar-info').innerHTML = `Cicilan per ${p.periode}: <b>${formatRupiah(p.nominalCicilan)}</b>`;
            document.getElementById('jumlah_bayar').value = Math.round(p.nominalCicilan);
        }
    });
}

function prosesBayar() {
    const pId = document.getElementById('bayar-nasabah').value;
    const jumlah = parseFloat(document.getElementById('jumlah_bayar').value);

    if(!pId || !jumlah) return showAlert('Gagal', 'Pilih nasabah dan masukkan jumlah', 'error');

    let pinjaman = getData('pinjaman');
    const index = pinjaman.findIndex(p => p.id === pId);
    
    if(index !== -1) {
        // Update Pinjaman
        pinjaman[index].sisaBayar -= jumlah;
        pinjaman[index].sisaAngsuran -= 1;
        if(pinjaman[index].sisaBayar <= 1000) { // Toleransi pembulatan
            pinjaman[index].sisaBayar = 0;
            pinjaman[index].lunas = true;
        }
        saveData('pinjaman', pinjaman);

        // Simpan Bukti
        const nasabah = getData('nasabah').find(n => n.id === pinjaman[index].nasabahId);
        let bukti = getData('bukti');
        const now = new Date();
        bukti.push({
            id: generateId(),
            pinjamanId: pId,
            nasabahId: nasabah.id,
            nama: nasabah.nama,
            jumlah: jumlah,
            tanggal: now.toLocaleDateString('id-ID'),
            waktu: now.toLocaleTimeString('id-ID'),
            angsuranKe: pinjaman[index].jmlAngsuran - pinjaman[index].sisaAngsuran // hitung sudah ke berapa
        });
        saveData('bukti', bukti);

        showAlert('Sukses', 'Pembayaran Berhasil!', 'success');
        setTimeout(() => window.location.reload(), 1500);
    }
}

// --- REKAP & TABUNGAN ---

function renderTabungan() {
    const tbody = document.getElementById('tbody-tabungan');
    if(!tbody) return;
    
    const pinjaman = getData('pinjaman');
    const nasabah = getData('nasabah');
    
    tbody.innerHTML = '';
    
    // Gabungkan tabungan jika 1 nasabah punya banyak pinjaman
    let rekapTabungan = {}; 
    pinjaman.forEach(p => {
        if(!rekapTabungan[p.nasabahId]) rekapTabungan[p.nasabahId] = 0;
        rekapTabungan[p.nasabahId] += p.tabungan;
    });

    let no = 1;
    for (const [nid, total] of Object.entries(rekapTabungan)) {
        const n = nasabah.find(x => x.id === nid);
        if(n) {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${no++}</td>
                <td>${n.nama}</td>
                <td>${formatRupiah(total)}</td>
            `;
            tbody.appendChild(tr);
        }
    }
}

function renderSaldo() {
    const pinjaman = getData('pinjaman');
    let totalPinjaman = 0; // Total yang harus dibayar nasabah (pokok + bunga)
    let totalDibayar = 0; // Yang sudah masuk
    let totalTabungan = 0;

    pinjaman.forEach(p => {
        totalPinjaman += p.totalBayar;
        totalDibayar += (p.totalBayar - p.sisaBayar);
        totalTabungan += p.tabungan;
    });

    if(document.getElementById('total-piutang')) 
        document.getElementById('total-piutang').innerText = formatRupiah(totalPinjaman - totalDibayar);
    
    if(document.getElementById('total-masuk'))
        document.getElementById('total-masuk').innerText = formatRupiah(totalDibayar);

    if(document.getElementById('total-tabungan'))
        document.getElementById('total-tabungan').innerText = formatRupiah(totalTabungan);
}

// --- BUKTI PEMBAYARAN ---
function renderBukti() {
    const container = document.getElementById('list-bukti');
    if(!container) return;

    const bukti = getData('bukti').reverse(); // Paling baru diatas
    const search = document.getElementById('search-bukti').value.toLowerCase();

    container.innerHTML = '';
    bukti.filter(b => b.nama.toLowerCase().includes(search)).forEach(b => {
        const div = document.createElement('div');
        div.className = 'card receipt';
        div.innerHTML = `
            <h4>KUITANSI PEMBAYARAN</h4>
            <p>${b.nama}</p>
            <h2>${formatRupiah(b.jumlah)}</h2>
            <p><small>${b.tanggal} - ${b.waktu}</small></p>
            <p>Angsuran Ke-${b.angsuranKe}</p>
        `;
        container.appendChild(div);
    });
}

// --- EXPORT & DELETE ALL ---
function hapusData(key) {
    if(confirm(`Hapus semua data ${key}?`)) {
        localStorage.removeItem(key);
        window.location.reload();
    }
}

function exportPDF(elementId, filename) {
    // Menggunakan library eksternal html2pdf (harus diload di HTML)
    const element = document.getElementById(elementId);
    html2pdf().from(element).save(filename);
}

function exportExcel(tableId, filename) {
    // Menggunakan library SheetJS
    const wb = XLSX.utils.table_to_book(document.getElementById(tableId));
    XLSX.writeFile(wb, filename);
}
