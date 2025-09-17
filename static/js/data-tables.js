/**
 * MorphX - Enhanced Data Tables
 * Interactive and responsive data tables with sorting, filtering, and pagination
 */

class MorphxDataTable {
    constructor(tableId, options = {}) {
        this.tableId = tableId;
        this.tableElement = document.getElementById(tableId);
        
        if (!this.tableElement) {
            console.error(`Table with ID "${tableId}" not found`);
            return;
        }
        
        // Default options
        this.options = {
            perPage: options.perPage || 10,
            paginated: options.paginated !== undefined ? options.paginated : true,
            sortable: options.sortable !== undefined ? options.sortable : true,
            searchable: options.searchable !== undefined ? options.searchable : true,
            filterable: options.filterable !== undefined ? options.filterable : true,
            responsive: options.responsive !== undefined ? options.responsive : true,
            emptyMessage: options.emptyMessage || 'No data available',
            columns: options.columns || []
        };
        
        // State
        this.state = {
            currentPage: 1,
            sortColumn: null,
            sortDirection: 'asc',
            searchTerm: '',
            filters: {},
            data: [],
            filteredData: []
        };
        
        // Initialize
        this.init();
    }
    
    init() {
        // Get table data
        this.extractTableData();
        
        // Make table responsive
        if (this.options.responsive) {
            this.makeTableResponsive();
        }
        
        // Make columns sortable
        if (this.options.sortable) {
            this.makeColumnsSortable();
        }
        
        // Add search functionality
        if (this.options.searchable) {
            this.addSearchFunctionality();
        }
        
        // Add filter functionality
        if (this.options.filterable && this.options.columns.length > 0) {
            this.addFilterFunctionality();
        }
        
        // Add pagination
        if (this.options.paginated) {
            this.addPagination();
        }
        
        // Initial render
        this.renderTable();
    }
    
    extractTableData() {
        const rows = this.tableElement.querySelectorAll('tbody tr');
        const headers = this.tableElement.querySelectorAll('thead th');
        
        // Extract column names if not provided
        if (this.options.columns.length === 0) {
            headers.forEach(header => {
                this.options.columns.push({
                    name: header.textContent.trim(),
                    key: header.dataset.key || header.textContent.trim().toLowerCase().replace(/\s+/g, '_'),
                    sortable: header.dataset.sortable !== 'false',
                    filterable: header.dataset.filterable !== 'false'
                });
            });
        }
        
        // Extract data from rows
        this.state.data = [];
        rows.forEach(row => {
            const rowData = {};
            const cells = row.querySelectorAll('td');
            
            cells.forEach((cell, index) => {
                const column = this.options.columns[index];
                if (column) {
                    rowData[column.key] = cell.innerHTML;
                    
                    // Store text content for searching/filtering
                    rowData[`${column.key}_text`] = cell.textContent.trim();
                }
            });
            
            // Store original DOM element reference
            rowData._element = row;
            
            this.state.data.push(rowData);
        });
        
        // Set filtered data initially to all data
        this.state.filteredData = [...this.state.data];
    }
    
    makeTableResponsive() {
        // Wrap table in responsive container if not already
        if (!this.tableElement.parentElement.classList.contains('responsive-table-container')) {
            const container = document.createElement('div');
            container.className = 'responsive-table-container';
            this.tableElement.parentNode.insertBefore(container, this.tableElement);
            container.appendChild(this.tableElement);
        }
        
        // Add responsive table class
        this.tableElement.classList.add('responsive-table');
    }
    
    makeColumnsSortable() {
        const headers = this.tableElement.querySelectorAll('thead th');
        
        headers.forEach((header, index) => {
            const column = this.options.columns[index];
            
            if (column && column.sortable !== false) {
                header.classList.add('sortable');
                
                header.addEventListener('click', () => {
                    this.sortBy(column.key);
                });
            }
        });
    }
    
    sortBy(columnKey) {
        // Toggle sort direction if already sorting by this column
        if (this.state.sortColumn === columnKey) {
            this.state.sortDirection = this.state.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.state.sortColumn = columnKey;
            this.state.sortDirection = 'asc';
        }
        
        // Sort the data
        this.state.filteredData.sort((a, b) => {
            const aValue = a[`${columnKey}_text`] || a[columnKey];
            const bValue = b[`${columnKey}_text`] || b[columnKey];
            
            // Check if values are numbers
            const aNum = Number(aValue);
            const bNum = Number(bValue);
            
            if (!isNaN(aNum) && !isNaN(bNum)) {
                return this.state.sortDirection === 'asc' ? aNum - bNum : bNum - aNum;
            }
            
            // String comparison
            const comparison = String(aValue).localeCompare(String(bValue));
            return this.state.sortDirection === 'asc' ? comparison : -comparison;
        });
        
        // Update sort indicators
        const headers = this.tableElement.querySelectorAll('thead th');
        
        headers.forEach((header, index) => {
            const column = this.options.columns[index];
            
            header.classList.remove('sorted-asc', 'sorted-desc');
            
            if (column && column.key === this.state.sortColumn) {
                header.classList.add(this.state.sortDirection === 'asc' ? 'sorted-asc' : 'sorted-desc');
            }
        });
        
        // Re-render the table
        this.renderTable();
    }
    
    addSearchFunctionality() {
        // Create search container
        const searchContainer = document.createElement('div');
        searchContainer.className = 'table-search';
        
        // Create search input
        const searchInputContainer = document.createElement('div');
        searchInputContainer.className = 'search-input';
        
        const searchIcon = document.createElement('i');
        searchIcon.className = 'fas fa-search search-icon';
        searchInputContainer.appendChild(searchIcon);
        
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'Search...';
        searchInput.addEventListener('input', (e) => {
            this.state.searchTerm = e.target.value.toLowerCase();
            this.filterData();
            this.state.currentPage = 1; // Reset to first page
            this.renderTable();
        });
        searchInputContainer.appendChild(searchInput);
        
        searchContainer.appendChild(searchInputContainer);
        
        // Insert search before table
        this.tableElement.parentElement.insertBefore(searchContainer, this.tableElement);
    }
    
    addFilterFunctionality() {
        // Only add filter if we have searchable columns
        const filterableColumns = this.options.columns.filter(col => col.filterable !== false);
        
        if (filterableColumns.length === 0) return;
        
        // Get or create search container
        let searchContainer = this.tableElement.parentElement.querySelector('.table-search');
        
        if (!searchContainer) {
            searchContainer = document.createElement('div');
            searchContainer.className = 'table-search';
            this.tableElement.parentElement.insertBefore(searchContainer, this.tableElement);
        }
        
        // Create filter button
        const filterBtn = document.createElement('button');
        filterBtn.className = 'filter-btn';
        filterBtn.innerHTML = '<i class="fas fa-filter"></i> Filter';
        
        // Create filter dropdown
        const filterDropdown = document.createElement('div');
        filterDropdown.className = 'table-filter-dropdown';
        
        // Add filter options for each column
        const filterContent = document.createElement('div');
        
        filterableColumns.forEach(column => {
            // Get unique values for this column
            const uniqueValues = new Set();
            
            this.state.data.forEach(row => {
                const value = row[`${column.key}_text`] || row[column.key];
                if (value) {
                    uniqueValues.add(value.toString().trim());
                }
            });
            
            // Create filter group
            if (uniqueValues.size > 0) {
                const filterGroup = document.createElement('div');
                filterGroup.className = 'filter-group';
                
                const filterTitle = document.createElement('div');
                filterTitle.className = 'filter-group-title';
                filterTitle.textContent = column.name;
                filterGroup.appendChild(filterTitle);
                
                // Add options
                Array.from(uniqueValues).sort().forEach(value => {
                    const option = document.createElement('div');
                    option.className = 'filter-option';
                    
                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.id = `filter-${column.key}-${value.replace(/\s+/g, '-')}`;
                    checkbox.value = value;
                    checkbox.dataset.column = column.key;
                    
                    const label = document.createElement('label');
                    label.htmlFor = checkbox.id;
                    label.textContent = value;
                    
                    option.appendChild(checkbox);
                    option.appendChild(label);
                    filterGroup.appendChild(option);
                });
                
                filterContent.appendChild(filterGroup);
            }
        });
        
        // Add buttons
        const filterButtons = document.createElement('div');
        filterButtons.className = 'filter-buttons';
        
        const resetBtn = document.createElement('button');
        resetBtn.className = 'reset-btn';
        resetBtn.textContent = 'Reset';
        resetBtn.addEventListener('click', () => {
            // Clear all checkboxes
            filterDropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });
            
            // Clear filters
            this.state.filters = {};
            this.filterData();
            this.renderTable();
            
            // Hide dropdown
            filterDropdown.classList.remove('show');
        });
        
        const applyBtn = document.createElement('button');
        applyBtn.className = 'apply-btn';
        applyBtn.textContent = 'Apply';
        applyBtn.addEventListener('click', () => {
            // Build filters from checkboxes
            const newFilters = {};
            
            filterDropdown.querySelectorAll('input[type="checkbox"]:checked').forEach(cb => {
                const column = cb.dataset.column;
                const value = cb.value;
                
                if (!newFilters[column]) {
                    newFilters[column] = [];
                }
                
                newFilters[column].push(value);
            });
            
            // Update filters
            this.state.filters = newFilters;
            this.filterData();
            this.state.currentPage = 1; // Reset to first page
            this.renderTable();
            
            // Hide dropdown
            filterDropdown.classList.remove('show');
        });
        
        filterButtons.appendChild(resetBtn);
        filterButtons.appendChild(applyBtn);
        
        filterDropdown.appendChild(filterContent);
        filterDropdown.appendChild(filterButtons);
        
        // Position dropdown relative to button
        const filterBtnContainer = document.createElement('div');
        filterBtnContainer.style.position = 'relative';
        filterBtnContainer.appendChild(filterBtn);
        filterBtnContainer.appendChild(filterDropdown);
        
        // Toggle dropdown
        filterBtn.addEventListener('click', () => {
            filterDropdown.classList.toggle('show');
        });
        
        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!filterBtnContainer.contains(e.target)) {
                filterDropdown.classList.remove('show');
            }
        });
        
        searchContainer.appendChild(filterBtnContainer);
    }
    
    filterData() {
        // Apply search and filters
        this.state.filteredData = this.state.data.filter(row => {
            // Search across all columns
            if (this.state.searchTerm) {
                const searchableColumns = this.options.columns.filter(col => col.searchable !== false);
                const found = searchableColumns.some(col => {
                    const value = row[`${col.key}_text`] || row[col.key] || '';
                    return value.toString().toLowerCase().includes(this.state.searchTerm);
                });
                
                if (!found) return false;
            }
            
            // Apply column filters
            for (const column in this.state.filters) {
                if (this.state.filters[column].length > 0) {
                    const value = row[`${column}_text`] || row[column] || '';
                    if (!this.state.filters[column].includes(value.toString().trim())) {
                        return false;
                    }
                }
            }
            
            return true;
        });
        
        // Apply current sort if set
        if (this.state.sortColumn) {
            this.sortBy(this.state.sortColumn);
        }
    }
    
    addPagination() {
        // Create pagination container
        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'table-pagination';
        paginationContainer.id = `${this.tableId}-pagination`;
        
        // Insert after table
        this.tableElement.parentElement.appendChild(paginationContainer);
    }
    
    renderPagination() {
        const container = document.getElementById(`${this.tableId}-pagination`);
        if (!container) return;
        
        const totalItems = this.state.filteredData.length;
        const totalPages = Math.ceil(totalItems / this.options.perPage);
        
        // Clear container
        container.innerHTML = '';
        
        // Don't show pagination if only one page
        if (totalPages <= 1) return;
        
        // Show pagination info
        const paginationInfo = document.createElement('div');
        paginationInfo.className = 'pagination-info';
        
        const startItem = (this.state.currentPage - 1) * this.options.perPage + 1;
        const endItem = Math.min(startItem + this.options.perPage - 1, totalItems);
        
        paginationInfo.textContent = `Showing ${startItem}-${endItem} of ${totalItems}`;
        container.appendChild(paginationInfo);
        
        // Show pagination controls
        const paginationControls = document.createElement('div');
        paginationControls.className = 'pagination-controls';
        
        // Previous button
        const prevBtn = document.createElement('button');
        prevBtn.className = `pagination-btn ${this.state.currentPage === 1 ? 'disabled' : ''}`;
        prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
        
        if (this.state.currentPage > 1) {
            prevBtn.addEventListener('click', () => {
                this.state.currentPage--;
                this.renderTable();
            });
        }
        
        paginationControls.appendChild(prevBtn);
        
        // Page buttons
        const maxVisiblePages = 5;
        let startPage = Math.max(1, this.state.currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
        
        // Adjust start page if we're near the end
        if (endPage === totalPages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            const pageBtn = document.createElement('button');
            pageBtn.className = `pagination-btn ${i === this.state.currentPage ? 'active' : ''}`;
            pageBtn.textContent = i;
            
            if (i !== this.state.currentPage) {
                pageBtn.addEventListener('click', () => {
                    this.state.currentPage = i;
                    this.renderTable();
                });
            }
            
            paginationControls.appendChild(pageBtn);
        }
        
        // Next button
        const nextBtn = document.createElement('button');
        nextBtn.className = `pagination-btn ${this.state.currentPage === totalPages ? 'disabled' : ''}`;
        nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
        
        if (this.state.currentPage < totalPages) {
            nextBtn.addEventListener('click', () => {
                this.state.currentPage++;
                this.renderTable();
            });
        }
        
        paginationControls.appendChild(nextBtn);
        container.appendChild(paginationControls);
    }
    
    renderTable() {
        const tbody = this.tableElement.querySelector('tbody');
        if (!tbody) return;
        
        // Clear tbody
        tbody.innerHTML = '';
        
        // Check if we have data
        if (this.state.filteredData.length === 0) {
            this.renderEmptyState(tbody);
            
            // Update pagination
            if (this.options.paginated) {
                this.renderPagination();
            }
            
            return;
        }
        
        // Calculate pagination
        let dataToShow = this.state.filteredData;
        
        if (this.options.paginated) {
            const startIndex = (this.state.currentPage - 1) * this.options.perPage;
            const endIndex = startIndex + this.options.perPage;
            dataToShow = this.state.filteredData.slice(startIndex, endIndex);
        }
        
        // Render rows
        dataToShow.forEach(row => {
            const tr = document.createElement('tr');
            
            this.options.columns.forEach(column => {
                const td = document.createElement('td');
                td.innerHTML = row[column.key] || '';
                tr.appendChild(td);
            });
            
            tbody.appendChild(tr);
        });
        
        // Update pagination
        if (this.options.paginated) {
            this.renderPagination();
        }
    }
    
    renderEmptyState(tbody) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = this.options.columns.length;
        
        const emptyState = document.createElement('div');
        emptyState.className = 'table-empty-state';
        
        const emptyIcon = document.createElement('div');
        emptyIcon.className = 'empty-icon';
        emptyIcon.innerHTML = '<i class="fas fa-inbox"></i>';
        
        const emptyTitle = document.createElement('div');
        emptyTitle.className = 'empty-title';
        emptyTitle.textContent = 'No data found';
        
        const emptyDescription = document.createElement('div');
        emptyDescription.className = 'empty-description';
        emptyDescription.textContent = this.options.emptyMessage;
        
        emptyState.appendChild(emptyIcon);
        emptyState.appendChild(emptyTitle);
        emptyState.appendChild(emptyDescription);
        
        td.appendChild(emptyState);
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
    
    // Public methods
    
    refresh() {
        this.extractTableData();
        this.filterData();
        this.renderTable();
    }
    
    search(term) {
        this.state.searchTerm = term.toLowerCase();
        this.filterData();
        this.state.currentPage = 1;
        this.renderTable();
        
        // Also update the search input if it exists
        const searchInput = this.tableElement.parentElement.querySelector('.search-input input');
        if (searchInput) {
            searchInput.value = term;
        }
    }
    
    resetFilters() {
        this.state.filters = {};
        this.state.searchTerm = '';
        this.filterData();
        this.state.currentPage = 1;
        this.renderTable();
        
        // Reset search input
        const searchInput = this.tableElement.parentElement.querySelector('.search-input input');
        if (searchInput) {
            searchInput.value = '';
        }
        
        // Reset filter checkboxes
        const filterDropdown = this.tableElement.parentElement.querySelector('.table-filter-dropdown');
        if (filterDropdown) {
            filterDropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });
        }
    }
    
    setPerPage(perPage) {
        this.options.perPage = perPage;
        this.state.currentPage = 1;
        this.renderTable();
    }
}

// Initialize data tables when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Auto-initialize tables with the 'data-table' attribute
    document.querySelectorAll('table[data-table]').forEach(table => {
        // Parse options from data attributes
        const options = {
            perPage: parseInt(table.dataset.perPage) || 10,
            paginated: table.dataset.paginated !== 'false',
            sortable: table.dataset.sortable !== 'false',
            searchable: table.dataset.searchable !== 'false',
            filterable: table.dataset.filterable !== 'false',
            responsive: table.dataset.responsive !== 'false',
            emptyMessage: table.dataset.emptyMessage || 'No data available'
        };
        
        // Initialize the table
        new MorphxDataTable(table.id, options);
    });
});