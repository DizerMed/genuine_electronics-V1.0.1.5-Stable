import re

with open('src/components/AdminPortal.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# Remove everything from {/* Admin Scanner Modal */} to the end
idx = code.find("{/* Admin Scanner Modal */}")
if idx != -1:
    code = code[:idx]

new_footer = """{/* Admin Scanner Modal */}
      <AdminScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        products={products || []}
        onProductScanned={(prod) => {
           setIsScannerOpen(false);
           handleOpenEditModal(prod);
        }}
        isDark={isDark}
        mode="inventory"
      />

      {/* Admin Bulk QR / Print Modal - We'll just use Single Qr if bulk doesn't exist */}
      {isBulkQrModalOpen && (
         <AdminSingleQrModal
           product={(products || [])[0] || null}
           storeSettings={storeSettings}
           onClose={() => setIsBulkQrModalOpen(false)}
           isDark={isDark}
         />
      )}

      {/* Staff Modals */}
      <AdminStaffProfileModal
        staff={viewingStaffProfile}
        posTransactions={posTransactions || []}
        onClose={() => setViewingStaffProfile(null)}
        isDark={isDark}
        onEdit={(staff) => {
          setViewingStaffProfile(null);
          setEditingStaffMember(staff);
          setStaffForm({
            name: staff.name,
            role: staff.role,
            phone: staff.phone || '',
            email: staff.email || '',
            status: staff.status,
            password: '',
            permissions: [],
            avatar: ''
          });
          setIsStaffModalOpen(true);
        }}
        onResetPassword={(staff) => {
          setResetPasswordStaff(staff);
        }}
        onToggleStatus={(staff) => {
          if (updateStaff) {
             updateStaff({ ...staff, status: staff.status === 'Active' ? 'Inactive' : 'Active' });
          }
        }}
      />

      <AdminStaffModal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        editingStaff={editingStaffMember}
        staffForm={staffForm}
        setStaffForm={setStaffForm}
        onSave={() => {
          if (editingStaffMember && updateStaff) {
             updateStaff({ ...editingStaffMember, ...staffForm });
          } else if (addStaff) {
             addStaff({ ...staffForm, pin: '0000', salesAmount: 0, salesCount: 0 } as any);
          }
          setIsStaffModalOpen(false);
        }}
        isDark={isDark}
      />

      <AdminStaffPasswordModal
        staff={resetPasswordStaff}
        isOpen={!!resetPasswordStaff}
        onClose={() => {
           setResetPasswordStaff(null);
        }}
        onResetPassword={(staffId, newPassword) => {
           if (resetPasswordStaff && updateStaff) {
             updateStaff({ ...resetPasswordStaff, passCode: newPassword } as any);
             alert("Password updated successfully!");
             setResetPasswordStaff(null);
           }
        }}
        isDark={isDark}
      />

      {/* Customer Modals */}
      <AdminCustomerCrmModal
        customer={selectedCustomerForCrm}
        posTransactions={posTransactions || []}
        onClose={() => setSelectedCustomerForCrm(null)}
        isDark={isDark}
        onSaveNotes={(customerId, notes) => {
           if (updateCustomer) updateCustomer({ id: customerId, notes: notes } as any);
        }}
      />

      <AdminCustomerPasswordModal
        customer={resetPasswordCustomer}
        isOpen={!!resetPasswordCustomer}
        onClose={() => {
           setResetPasswordCustomer(null);
        }}
        onResetPassword={(userId, newPass) => {
           if (resetPasswordCustomer && updateCustomer) {
             updateCustomer({ id: userId, passCode: newPass } as any);
             alert("Password updated successfully!");
             setResetPasswordCustomer(null);
           }
        }}
        isDark={isDark}
      />

    </div>
  );
};

export default AdminPortal;
"""

code = code + new_footer

with open('src/components/AdminPortal.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print("Fixed AdminPortal.tsx props!")
